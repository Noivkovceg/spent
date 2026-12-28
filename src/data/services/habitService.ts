import {nanoid} from 'nanoid';
import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';
import {Habit} from '../database/models/Habit';
import {HabitEntry} from '../database/models/HabitEntry';
import {MonthGoal} from '../database/models/MonthGoal';
import {assertUserId} from './assertUserId';
import {assertDay, assertMinute, assertNumber, assertPlanCategory, assertText, assertTitle, named} from './planRules';
import {oneOf} from '../../domain/oneOf';
import {CATEGORY_SORT_STEP} from '../../domain/categoryOrder';
import {
  BOUNDS,
  HABIT_KINDS,
  HABIT_SOURCES,
  HABIT_STATES,
  TIMER_LINKS,
  type HabitData,
  type HabitEntryData,
} from '../../domain/habits';
import {EVERY_DAY} from '../../domain/weekdays';
import type {IsoDay} from '../../domain/types';

/** Habits and their days (schema v8). What was said by hand always beats what a timer ticked. */

export type HabitFields = Omit<HabitData, 'id' | 'userId' | 'archivedAt' | 'sortOrder'>;

/** A habit nobody has said more about than its name: a yes or no, every day, no reminder. */
const PLAIN: Omit<HabitFields, 'title' | 'color'> = {
  question: '',
  note: '',
  kind: 'yesNo',
  unit: '',
  target: 1,
  targetKind: 'atLeast',
  times: 1,
  perDays: 1,
  categoryId: null,
  icon: null,
  reminderMinute: null,
  reminderDays: EVERY_DAY,
  timerBy: 'none',
  timerTitle: '',
  timerMinutes: 0,
  takesMinutes: 0,
};

const habitsOf = () => database.get<Habit>('habits');
const entriesOf = () => database.get<HabitEntry>('habit_entries');

const toHabitData = (habit: Habit): HabitData => ({
  id: habit.id,
  userId: habit.userId,
  title: habit.title,
  question: habit.question,
  note: habit.note,
  kind: oneOf(HABIT_KINDS, habit.kind),
  unit: habit.unit,
  target: habit.target,
  targetKind: oneOf(BOUNDS, habit.targetKind),
  times: Math.max(1, habit.times),
  perDays: Math.max(1, habit.perDays),
  categoryId: habit.categoryId || null,
  icon: habit.icon || null,
  color: habit.color,
  reminderMinute: habit.reminderMinute ?? null,
  reminderDays: habit.reminderDays,
  timerBy: oneOf(TIMER_LINKS, habit.timerBy),
  timerTitle: habit.timerTitle,
  timerMinutes: habit.timerMinutes,
  takesMinutes: habit.takesMinutes,
  archivedAt: habit.archivedAt ?? null,
  sortOrder: habit.sortOrder,
});

/** A day's row as SQLite holds it. A habit's page reads years of them, so no Model is made for each. */
type RawEntryRow = Record<'id' | 'habit_id' | 'day' | 'state' | 'source' | 'note', string> & {value: number};

const toEntryData = (row: RawEntryRow): HabitEntryData => ({
  id: row.id,
  habitId: row.habit_id,
  // Written from a checked day, here and by a restore.
  day: row.day as IsoDay,
  state: oneOf(HABIT_STATES, row.state),
  value: row.value,
  source: oneOf(HABIT_SOURCES, row.source),
  note: row.note,
});

const readEntries = async (...conditions: Q.Clause[]): Promise<HabitEntryData[]> => {
  // unsafeFetchRaw is typed any[]; the rows are schema.ts's habit_entries table.
  const rows: RawEntryRow[] = await entriesOf()
    .query(...conditions, Q.sortBy('day', Q.asc))
    .unsafeFetchRaw();
  return rows.map(toEntryData);
};

const assertHabit = async (userId: string, fields: Partial<HabitFields>): Promise<void> => {
  assertTitle(fields.title);
  assertText(fields.question);
  assertText(fields.unit);
  assertText(fields.timerTitle);
  assertText(fields.note, true);
  assertNumber(fields.target);
  assertNumber(fields.times, 1);
  assertNumber(fields.perDays, 1);
  assertNumber(fields.timerMinutes);
  assertNumber(fields.takesMinutes);
  assertMinute(fields.reminderMinute);
  await assertPlanCategory(userId, fields.categoryId);
};

/** Makes a habit, last in the list. Returns its id. */
export const createHabit = async (
  userId: string,
  fields: Pick<HabitFields, 'title' | 'color'> & Partial<HabitFields>,
): Promise<string> => {
  assertUserId(userId, 'habit');
  const id = nanoid(24);
  await database.write(async () => {
    await assertHabit(userId, fields);
    const [last] = await habitsOf()
      .query(Q.where('user_id', userId), Q.sortBy('sort_order', Q.desc), Q.take(1))
      .fetch();
    await habitsOf().create(habit => {
      habit._raw.id = id;
      habit.userId = userId;
      Object.assign(habit, PLAIN, named(fields), {title: fields.title.trim()});
      habit.archivedAt = null;
      habit.sortOrder = (last?.sortOrder ?? 0) + CATEGORY_SORT_STEP;
    });
  });
  return id;
};

export const updateHabit = async (habitId: string, patch: Partial<HabitFields>): Promise<void> => {
  const fields = named(patch);
  await database.write(async () => {
    const habit = await habitsOf().find(habitId);
    await assertHabit(habit.userId, fields);
    if (Object.keys(fields).length > 0) {
      await habit.update(h => Object.assign(h, fields, fields.title === undefined ? {} : {title: fields.title.trim()}));
    }
  });
};

/** Puts a habit away, or brings it back. Its days stay. */
export const setHabitArchived = async (habitId: string, archived: boolean, now: number = Date.now()): Promise<void> => {
  await database.write(async () => {
    const habit = await habitsOf().find(habitId);
    await habit.update(h => {
      h.archivedAt = archived ? now : null;
    });
  });
};

/** Puts the habits in the order given. */
export const reorderHabits = async (habitIds: readonly string[]): Promise<void> => {
  await database.write(async () => {
    const habits = await habitsOf()
      .query(Q.where('id', Q.oneOf([...habitIds])))
      .fetch();
    await database.batch(
      habits.map(habit =>
        habit.prepareUpdate(h => {
          h.sortOrder = (habitIds.indexOf(habit.id) + 1) * CATEGORY_SORT_STEP;
        }),
      ),
    );
  });
};

/** Deletes a habit and its days; a month's goal about it stays, as its words. */
export const deleteHabit = async (habitId: string): Promise<void> => {
  await database.write(async () => {
    const habit = await habitsOf().find(habitId);
    const [days, goals] = await Promise.all([
      entriesOf().query(Q.where('habit_id', habitId)).fetch(),
      database.get<MonthGoal>('month_goals').query(Q.where('habit_id', habitId)).fetch(),
    ]);
    await database.batch([
      habit.prepareDestroyPermanently(),
      ...days.map(day => day.prepareDestroyPermanently()),
      ...goals.map(goal =>
        goal.prepareUpdate(g => {
          g.habitId = null;
          g.kind = 'words';
        }),
      ),
    ]);
  });
};

/**
 * Says how a habit went on a day. One entry a day: said again, it replaces the first. A timer or an
 * import never replaces what was said by hand. Returns whether anything was written.
 */
export const setHabitEntry = async (
  habitId: string,
  day: IsoDay,
  what: Pick<HabitEntryData, 'state' | 'value'> & Partial<Pick<HabitEntryData, 'source' | 'note'>>,
): Promise<boolean> => {
  const source = what.source ?? 'hand';
  let written = false;
  await database.write(async () => {
    assertDay(day);
    assertNumber(what.value);
    assertText(what.note, true);
    const habit = await habitsOf().find(habitId);
    const [said] = await entriesOf().query(Q.where('habit_id', habitId), Q.where('day', day)).fetch();
    if (said && source !== 'hand' && said.source === 'hand') {
      return;
    }
    written = true;
    if (said) {
      await said.update(entry => {
        entry.state = what.state;
        entry.value = what.value;
        entry.source = source;
        entry.note = what.note ?? entry.note;
      });
      return;
    }
    await entriesOf().create(entry => {
      entry.userId = habit.userId;
      entry.habitId = habitId;
      entry.day = day;
      entry.state = what.state;
      entry.value = what.value;
      entry.source = source;
      entry.note = what.note ?? '';
    });
  });
  return written;
};

/** Takes back what was said about a day. `source`: only when it was said by that one. */
export const clearHabitEntry = async (
  habitId: string,
  day: IsoDay,
  source?: HabitEntryData['source'],
): Promise<void> => {
  await database.write(async () => {
    const said = await entriesOf().query(Q.where('habit_id', habitId), Q.where('day', day)).fetch();
    await database.batch(
      said
        .filter(entry => source === undefined || entry.source === source)
        .map(entry => entry.prepareDestroyPermanently()),
    );
  });
};

/** Puts a day back as it was before a change, whoever had said it: the undo of a tick. Null: nothing was said. */
export const putBackHabitEntry = async (
  habitId: string,
  day: IsoDay,
  was: Pick<HabitEntryData, 'state' | 'value' | 'source' | 'note'> | null,
): Promise<void> => {
  await database.write(async () => {
    const habit = await habitsOf().find(habitId);
    const said = await entriesOf().query(Q.where('habit_id', habitId), Q.where('day', day)).fetch();
    await database.batch([
      ...said.map(entry => entry.prepareDestroyPermanently()),
      ...(was
        ? [
            entriesOf().prepareCreate(entry => {
              entry.userId = habit.userId;
              entry.habitId = habitId;
              entry.day = day;
              entry.state = was.state;
              entry.value = was.value;
              entry.source = was.source;
              entry.note = was.note;
            }),
          ]
        : []),
    ]);
  });
};

/** The habits in the user's order; the archived ones too when asked. */
export const getHabits = async (userId: string, archivedToo = false): Promise<HabitData[]> =>
  (
    await habitsOf()
      .query(
        Q.where('user_id', userId),
        ...(archivedToo ? [] : [Q.where('archived_at', null)]),
        Q.sortBy('sort_order', Q.asc),
      )
      .fetch()
  ).map(toHabitData);

export const getHabitById = async (habitId: string): Promise<HabitData | null> => {
  const [habit] = await habitsOf().query(Q.where('id', habitId)).fetch();
  return habit ? toHabitData(habit) : null;
};

/** Every habit's days from `from` to `to`, oldest first. */
export const getHabitEntries = (userId: string, from: IsoDay, to: IsoDay): Promise<HabitEntryData[]> =>
  readEntries(Q.where('user_id', userId), Q.where('day', Q.gte(from)), Q.where('day', Q.lte(to)));

/** One habit's whole history, oldest first. */
export const getEntriesOfHabit = (habitId: string): Promise<HabitEntryData[]> =>
  readEntries(Q.where('habit_id', habitId));

/** What was said about one habit on one day. */
export const getHabitEntry = async (habitId: string, day: IsoDay): Promise<HabitEntryData | null> =>
  (await readEntries(Q.where('habit_id', habitId), Q.where('day', day)))[0] ?? null;
