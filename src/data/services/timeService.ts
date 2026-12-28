import {nanoid} from 'nanoid';
import {Q, type Model} from '@nozbe/watermelondb';
import {database} from '../database/database';
import {Expense} from '../database/models/Expense';
import {Task} from '../database/models/Task';
import {TimeEntry} from '../database/models/TimeEntry';
import {assertUserId} from './assertUserId';
import {isUsersCategoryOfKind} from './categoryKind';
import {findCategoryIdForTitle} from './expenseService';
import {closestTitle} from '../../domain/looseTitle';
import {titleKey} from '../../domain/titleKey';
import {MAX_ENTRY_MS, MINUTE_MS, type Span, type TimeEntryData} from '../../domain/time';

/**
 * The time spent (schema v7). One timer runs at a time: starting another stops the first at that
 * moment, so nothing is lost and nothing is counted twice by accident. An entry typed in by hand may
 * overlap others (a call taken during work).
 */

export type TimeRule = 'endBeforeStart' | 'inFuture' | 'tooLong' | 'notAnExpenseCategory' | 'notATask';

/** A write refused because it would store an impossible time. The UI maps `rule` to words. */
export class TimeRuleError extends Error {
  readonly rule: TimeRule;
  constructor(rule: TimeRule) {
    super(`Time rule broken: ${rule}`);
    this.name = 'TimeRuleError';
    this.rule = rule;
  }
}

const toEntryData = (entry: TimeEntry): TimeEntryData => ({
  id: entry.id,
  userId: entry.userId,
  taskId: entry.taskId || null,
  title: entry.title,
  categoryId: entry.categoryId || null,
  startAt: entry.startAt,
  endAt: entry.endAt ?? null,
});

const entriesOf = () => database.get<TimeEntry>('time_entries');

const fetchRunning = (userId: string): Promise<TimeEntry[]> =>
  entriesOf().query(Q.where('user_id', userId), Q.where('end_at', null), Q.sortBy('start_at', Q.desc)).fetch();

/** A clock a minute ahead of a time just picked is not "the future". */
const FUTURE_SLACK_MS = MINUTE_MS;

/** Which rule a pair of times breaks, or null. The form asks before it saves; the writes ask again. */
export const brokenTimeRule = (startAt: number, endAt: number | null, now: number): TimeRule | null => {
  if (startAt > now + FUTURE_SLACK_MS || (endAt !== null && endAt > now + FUTURE_SLACK_MS)) {
    return 'inFuture';
  }
  if (endAt !== null && endAt <= startAt) {
    return 'endBeforeStart';
  }
  return (endAt ?? now) - startAt > MAX_ENTRY_MS && endAt !== null ? 'tooLong' : null;
};

const assertTimes = (startAt: number, endAt: number | null, now: number): void => {
  const broken = brokenTimeRule(startAt, endAt, now);
  if (broken) {
    throw new TimeRuleError(broken);
  }
};

const assertCategory = async (userId: string, categoryId: string | null | undefined): Promise<void> => {
  if (categoryId && !(await isUsersCategoryOfKind(userId, categoryId, 'expense'))) {
    throw new TimeRuleError('notAnExpenseCategory');
  }
};

/** What an entry is about: a task's own words, or the ones given. A task's category goes with it unless another is given. */
interface EntrySubject {
  taskId?: string | null;
  title?: string;
  categoryId?: string | null;
}

const resolveSubject = async (
  userId: string,
  subject: EntrySubject,
): Promise<{taskId: string | null; title: string; categoryId: string | null}> => {
  if (subject.taskId) {
    const [task] = await database
      .get<Task>('tasks')
      .query(Q.where('id', subject.taskId), Q.where('user_id', userId))
      .fetch();
    if (!task) {
      throw new TimeRuleError('notATask');
    }
    if (subject.categoryId === undefined) {
      return {taskId: task.id, title: task.title, categoryId: task.categoryId || null};
    }
    await assertCategory(userId, subject.categoryId);
    return {taskId: task.id, title: task.title, categoryId: subject.categoryId};
  }
  await assertCategory(userId, subject.categoryId);
  return {taskId: null, title: (subject.title ?? '').trim(), categoryId: subject.categoryId ?? null};
};

/** A running entry, closed at `at` (never before its own start, never longer than an entry may be). */
const prepareStop = (entry: TimeEntry, at: number): Model =>
  entry.prepareUpdate(e => {
    e.endAt = Math.min(Math.max(at, e.startAt + 1000), e.startAt + MAX_ENTRY_MS);
  });

/**
 * Starts a timer now (or at `startAt`, a tap on the widget the app hears of later). A timer already
 * running stops at that moment, unless this one is `meanwhile`: then the first runs on under it, and
 * only another "meanwhile" on top of it stops. With no title it is untitled: the finish screen asks.
 */
export const startTimer = async (
  userId: string,
  subject: EntrySubject = {},
  options: {id?: string; startAt?: number; now?: number; meanwhile?: boolean} = {},
): Promise<string> => {
  assertUserId(userId, 'time entry');
  const now = options.now ?? Date.now();
  const startAt = options.startAt ?? now;
  const id = options.id ?? nanoid(24);
  await database.write(async () => {
    if (options.id && (await entriesOf().query(Q.where('id', options.id)).fetchCount()) > 0) {
      return; // the same tap heard twice
    }
    assertTimes(startAt, null, now);
    const about = await resolveSubject(userId, subject);
    const running = await fetchRunning(userId);
    // Newest first: all but the last are on top of it.
    const ending = options.meanwhile ? running.slice(0, -1) : running;
    await database.batch([
      ...ending.map(entry => prepareStop(entry, startAt)),
      entriesOf().prepareCreate(e => {
        e._raw.id = id;
        e.userId = userId;
        e.taskId = about.taskId;
        e.title = about.title;
        e.categoryId = about.categoryId;
        e.startAt = startAt;
        e.endAt = null;
      }),
    ]);
  });
  return id;
};

/**
 * Stops the timer started last; one it was running on top of goes on. `entryId` names another to stop.
 * Returns the finished entry, or null when none was running.
 */
export const stopTimer = async (
  userId: string,
  at: number = Date.now(),
  entryId?: string,
): Promise<TimeEntryData | null> => {
  let stopped: TimeEntry | undefined;
  await database.write(async () => {
    const running = await fetchRunning(userId);
    stopped = entryId === undefined ? running[0] : running.find(entry => entry.id === entryId);
    if (stopped) {
      await database.batch(prepareStop(stopped, at));
    }
  });
  return stopped ? toEntryData(stopped) : null;
};

/** Undoes a stop: the timer runs on as if it had never stopped, unless another has started since. */
export const resumeTimer = async (entryId: string): Promise<void> => {
  await database.write(async () => {
    const entry = await entriesOf().find(entryId);
    const running = await fetchRunning(entry.userId);
    // One that was going on beneath it, or on top of it, is no reason not to.
    if (running.some(other => other.startAt >= (entry.endAt ?? 0))) {
      return;
    }
    await entry.update(e => {
      e.endAt = null;
    });
  });
};

/** Adds a stretch of time typed in by hand. */
export const createTimeEntry = async (
  userId: string,
  input: EntrySubject & {startAt: number; endAt: number},
  now: number = Date.now(),
): Promise<string> => {
  assertUserId(userId, 'time entry');
  const id = nanoid(24);
  await database.write(async () => {
    assertTimes(input.startAt, input.endAt, now);
    const about = await resolveSubject(userId, input);
    await entriesOf().create(e => {
      e._raw.id = id;
      e.userId = userId;
      e.taskId = about.taskId;
      e.title = about.title;
      e.categoryId = about.categoryId;
      e.startAt = input.startAt;
      e.endAt = input.endAt;
    });
  });
  return id;
};

/**
 * Changes an entry: what it was, when it started, when it ended. A running one keeps running unless
 * an end is given. `endAt: null` on a finished entry is refused by the type: a finished one stays so.
 */
export const updateTimeEntry = async (
  entryId: string,
  patch: EntrySubject & {startAt?: number; endAt?: number},
  now: number = Date.now(),
): Promise<void> => {
  await database.write(async () => {
    const entry = await entriesOf().find(entryId);
    const startAt = patch.startAt ?? entry.startAt;
    const endAt = patch.endAt ?? entry.endAt ?? null;
    if (patch.startAt !== undefined || patch.endAt !== undefined) {
      assertTimes(startAt, endAt, now);
    }
    const renamed = patch.taskId !== undefined || patch.title !== undefined || patch.categoryId !== undefined;
    const about = renamed
      ? await resolveSubject(entry.userId, {
          taskId: patch.taskId === undefined ? entry.taskId : patch.taskId,
          title: patch.title ?? entry.title,
          categoryId: patch.categoryId === undefined ? entry.categoryId : patch.categoryId,
        })
      : null;
    await entry.update(e => {
      e.startAt = startAt;
      e.endAt = endAt;
      if (about) {
        e.taskId = about.taskId;
        e.title = about.title;
        e.categoryId = about.categoryId;
      }
    });
  });
};

/** Deletes an entry. Expenses paid during it stay, no longer tied to a time. */
export const deleteTimeEntry = async (entryId: string): Promise<void> => {
  await database.write(async () => {
    const entry = await entriesOf().find(entryId);
    const paid = await database.get<Expense>('expenses').query(Q.where('time_entry_id', entryId)).fetch();
    await database.batch(
      entry.prepareDestroyPermanently(),
      ...paid.map(expense =>
        expense.prepareUpdate(e => {
          e.timeEntryId = null;
        }),
      ),
    );
  });
};

/** The timers running now, the one started last first. */
export const getRunningEntries = async (userId: string): Promise<TimeEntryData[]> =>
  (await fetchRunning(userId)).map(toEntryData);

/** The timer running now (the one started last, when two are), or null. */
export const getRunningEntry = async (userId: string): Promise<TimeEntryData | null> =>
  (await getRunningEntries(userId))[0] ?? null;

export const getTimeEntryById = async (entryId: string): Promise<TimeEntryData | null> => {
  const [entry] = await entriesOf().query(Q.where('id', entryId)).fetch();
  return entry ? toEntryData(entry) : null;
};

/** Every entry spent on a task. */
export const getEntriesOfTask = async (taskId: string): Promise<TimeEntryData[]> =>
  (await entriesOf().query(Q.where('task_id', taskId)).fetch()).map(toEntryData);

/** The categories of the last entries, one per entry: which ones to offer first. */
export const getRecentCategoryIds = async (userId: string): Promise<string[]> => {
  const recent = await entriesOf()
    .query(Q.where('user_id', userId), Q.where('category_id', Q.notEq(null)), Q.sortBy('start_at', Q.desc), Q.take(200))
    .fetch();
  return recent.map(entry => entry.categoryId ?? '');
};

/** Every entry with some of its time inside `window`, oldest first; the running one included. */
export const getEntriesIn = async (userId: string, window: Span): Promise<TimeEntryData[]> => {
  const entries = await entriesOf()
    .query(
      Q.where('user_id', userId),
      Q.where('start_at', Q.lt(window.end)),
      Q.or(
        // However long it has run.
        Q.where('end_at', null),
        // An index range: no finished entry is longer than MAX_ENTRY_MS, so none that starts before this reaches in.
        Q.and(Q.where('start_at', Q.gte(window.start - MAX_ENTRY_MS)), Q.where('end_at', Q.gt(window.start))),
      ),
      Q.sortBy('start_at', Q.asc),
    )
    .fetch();
  return entries.map(toEntryData);
};

/**
 * The category a title was last given: by a time entry first, then by an expense ("Taxi" typed on a
 * timer finds the category taxi money goes to); with none, the one of a title much like it, in the
 * same order. Null when the title is like nothing before.
 */
export const findCategoryIdForTimeTitle = async (userId: string, title: string): Promise<string | null> => {
  const key = titleKey(title);
  if (key === '') {
    return null;
  }
  const recent = await entriesOf()
    .query(
      Q.where('user_id', userId),
      Q.where('category_id', Q.notEq(null)),
      Q.where('title', Q.notEq('')),
      Q.sortBy('start_at', Q.desc),
      Q.take(400),
    )
    .fetch();
  return (
    recent.find(entry => titleKey(entry.title) === key)?.categoryId ||
    (await findCategoryIdForTitle(userId, title, {sameOnly: true})) ||
    closestTitle(title, recent)?.categoryId ||
    findCategoryIdForTitle(userId, title)
  );
};

/** Words used before, with what they were given. */
export interface RecentTitle {
  title: string;
  categoryId: string | null;
  taskId: string | null;
}

/** The titles used lately, newest first, each once: what the finish screen offers to pick from. */
export const getRecentTitles = async (userId: string, limit: number): Promise<RecentTitle[]> => {
  const recent = await entriesOf()
    .query(Q.where('user_id', userId), Q.where('title', Q.notEq('')), Q.sortBy('start_at', Q.desc), Q.take(200))
    .fetch();
  const byKey = new Map<string, RecentTitle>();
  for (const entry of recent) {
    const key = titleKey(entry.title);
    if (!byKey.has(key)) {
      byKey.set(key, {title: entry.title, categoryId: entry.categoryId || null, taskId: entry.taskId || null});
    }
  }
  return [...byKey.values()].slice(0, limit);
};

/** An expense paid during an entry, as the day's list and the reports need it. */
export interface PaidDuring {
  id: string;
  entryId: string;
  title: string;
  amount: number;
}

/** The expenses paid during each of these entries. */
export const getExpensesOfEntries = async (entryIds: readonly string[]): Promise<PaidDuring[]> => {
  if (entryIds.length === 0) {
    return [];
  }
  const expenses = await database
    .get<Expense>('expenses')
    .query(Q.where('time_entry_id', Q.oneOf([...entryIds])))
    .fetch();
  return expenses.map(e => ({id: e.id, entryId: e.timeEntryId ?? '', title: e.title, amount: e.amount}));
};
