import {nanoid} from 'nanoid';
import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';
import {Task} from '../database/models/Task';
import {TimeEntry} from '../database/models/TimeEntry';
import {assertUserId} from './assertUserId';
import {isUsersCategoryOfKind} from './categoryKind';
import {isCalendarDay, toDayKey} from '../../domain/dates';
import {CATEGORY_SORT_STEP} from '../../domain/categoryOrder';
import type {IsoDay} from '../../domain/types';
import {MAX_INTERVAL} from '../../domain/recurrence';
import {nextTaskDay} from '../../domain/taskRepeat';
import {PLAIN_TASK_PLAN, REPEAT_UNITS, type TaskData} from '../../domain/time';
import {named} from './planRules';

/** The longest a task may be planned for, or be reminded of ahead: 60 days. */
const MAX_TASK_MINUTES = 86_400;

/** A task about which only its title was said. */
const PLAIN_TASK: Omit<TaskFields, 'title'> = {note: '', categoryId: null, plannedDay: null, ...PLAIN_TASK_PLAN};

/** The local day a moment is on. */
const localDayOf = (moment: number): IsoDay => toDayKey(new Date(moment)) as IsoDay; // toDayKey's shape is YYYY-MM-DD

/** Tasks (schema v7): things to do. The time spent on them is timeService's. */

type TaskRule = 'noTitle' | 'notAnExpenseCategory' | 'notADay' | 'notATime' | 'notARepeat' | 'notATask';

/** A write refused because it would store an invalid task. The UI checks first; this is the net. */
class TaskRuleError extends Error {
  readonly rule: TaskRule;
  constructor(rule: TaskRule) {
    super(`Task rule broken: ${rule}`);
    this.name = 'TaskRuleError';
    this.rule = rule;
  }
}

/** What a form sets. Everything else about a task is worked out. */
export type TaskFields = Omit<TaskData, 'id' | 'userId' | 'doneAt' | 'sortOrder'>;

const tasksOf = () => database.get<Task>('tasks');

const toTaskData = (task: Task): TaskData => ({
  id: task.id,
  userId: task.userId,
  title: task.title,
  note: task.note,
  categoryId: task.categoryId || null,
  plannedDay: task.plannedDay && isCalendarDay(task.plannedDay) ? task.plannedDay : null,
  doneAt: task.doneAt ?? null,
  sortOrder: task.sortOrder,
  startMinute: task.startMinute ?? null,
  minutes: task.minutes ?? null,
  repeatEvery: task.repeatEvery ?? null,
  repeatUnit: REPEAT_UNITS.find(unit => unit === task.repeatUnit) ?? null,
  repeatDays: task.repeatDays ?? null,
  parentId: task.parentId || null,
  remindMinutes: task.remindMinutes ?? null,
  starred: task.starred ?? false,
});

const refuseIf = (broken: boolean, rule: TaskRule): void => {
  if (broken) {
    throw new TaskRuleError(rule);
  }
};

const isWhole = (value: number | null | undefined, least: number, most: number): boolean =>
  value === null || value === undefined || (Number.isInteger(value) && value >= least && value <= most);

const assertFields = async (userId: string, fields: Partial<TaskFields>): Promise<void> => {
  refuseIf(fields.title?.trim() === '', 'noTitle');
  refuseIf(!!fields.plannedDay && !isCalendarDay(fields.plannedDay), 'notADay');
  refuseIf(!isWhole(fields.startMinute, 0, 1439), 'notATime');
  refuseIf(
    !isWhole(fields.minutes, 1, MAX_TASK_MINUTES) || !isWhole(fields.remindMinutes, 0, MAX_TASK_MINUTES),
    'notATime',
  );
  refuseIf(!isWhole(fields.repeatEvery, 1, MAX_INTERVAL), 'notARepeat');
  if (fields.categoryId && !(await isUsersCategoryOfKind(userId, fields.categoryId, 'expense'))) {
    throw new TaskRuleError('notAnExpenseCategory');
  }
  if (fields.parentId) {
    const [parent] = await tasksOf().query(Q.where('id', fields.parentId), Q.where('user_id', userId)).fetch();
    // One level: a step has no steps of its own.
    refuseIf(!parent || !!parent.parentId, 'notATask');
  }
};

/** Makes a task, last in the list. Returns its id. */
export const createTask = async (
  userId: string,
  fields: Pick<TaskFields, 'title'> & Partial<TaskFields>,
): Promise<string> => {
  assertUserId(userId, 'task');
  const id = nanoid(24);
  await database.write(async () => {
    await assertFields(userId, fields);
    const [last] = await tasksOf().query(Q.where('user_id', userId), Q.sortBy('sort_order', Q.desc), Q.take(1)).fetch();
    await tasksOf().create(task => {
      task._raw.id = id;
      task.userId = userId;
      Object.assign(task, PLAIN_TASK, named(fields), {title: fields.title.trim()});
      task.doneAt = null;
      task.sortOrder = (last?.sortOrder ?? 0) + CATEGORY_SORT_STEP;
    });
  });
  return id;
};

/**
 * Changes a task. Its time entries follow its title and category, so a renamed task is one line in the
 * reports and not two.
 */
export const updateTask = async (taskId: string, patch: Partial<TaskFields>): Promise<void> => {
  const fields = named(patch);
  await database.write(async () => {
    const task = await tasksOf().find(taskId);
    await assertFields(task.userId, fields);
    if (Object.keys(fields).length === 0) {
      return;
    }
    const title = fields.title?.trim();
    const entries =
      title === undefined && fields.categoryId === undefined
        ? []
        : await database.get<TimeEntry>('time_entries').query(Q.where('task_id', taskId)).fetch();
    await database.batch(
      task.prepareUpdate(t => Object.assign(t, fields, title === undefined ? {} : {title})),
      ...entries.map(entry =>
        entry.prepareUpdate(e => {
          if (title !== undefined) {
            e.title = title;
          }
          if (fields.categoryId !== undefined) {
            e.categoryId = fields.categoryId;
          }
        }),
      ),
    );
  });
};

const stepsOf = (taskId: string): Promise<Task[]> => tasksOf().query(Q.where('parent_id', taskId)).fetch();

/** The day a repeating task comes round again once it is done at `doneAt`; null for one that does not. */
const nextDayOf = (task: TaskData, doneAt: number): IsoDay | null => {
  if (task.repeatEvery === null || task.repeatUnit === null) {
    return null;
  }
  const doneOn = localDayOf(doneAt);
  return nextTaskDay(
    {every: task.repeatEvery, unit: task.repeatUnit, days: task.repeatDays},
    task.plannedDay ?? doneOn,
    doneOn,
  );
};

/** A repeating task's next round, with its steps open again. */
const prepareNext = async (task: Task, doneAt: number): Promise<Task[]> => {
  const about = toTaskData(task);
  const day = nextDayOf(about, doneAt);
  if (day === null) {
    return [];
  }
  const id = nanoid(24);
  const copy = (of: Task, over: {id: string; plannedDay: string | null; parentId: string | null}): Task =>
    tasksOf().prepareCreate(next => {
      const {id: newId, ...fields} = {...toTaskData(of), ...over, doneAt: null};
      next._raw.id = newId;
      Object.assign(next, fields);
    });
  return [
    copy(task, {id, plannedDay: day, parentId: about.parentId}),
    ...(await stepsOf(task.id)).map(step => copy(step, {id: nanoid(24), plannedDay: step.plannedDay, parentId: id})),
  ];
};

/** The round that ticking a task off made, while nobody has done anything with it. */
const findNext = async (task: Task): Promise<Task[]> => {
  const day = task.doneAt === null ? null : nextDayOf(toTaskData(task), task.doneAt);
  if (day === null) {
    return [];
  }
  const [next] = await tasksOf()
    .query(
      Q.where('user_id', task.userId),
      Q.where('title', task.title),
      Q.where('planned_day', day),
      Q.where('done_at', null),
      Q.where('repeat_unit', task.repeatUnit),
      Q.where('id', Q.notEq(task.id)),
    )
    .fetch();
  if (!next || (await database.get('time_entries').query(Q.where('task_id', next.id)).fetchCount()) > 0) {
    return [];
  }
  return [next, ...(await stepsOf(next.id))];
};

/**
 * Ticks a task off, or opens it again. A repeating one makes its next round when it is ticked off, and
 * takes that round back when it is opened again.
 */
export const setTaskDone = async (taskId: string, done: boolean, now: number = Date.now()): Promise<void> => {
  await database.write(async () => {
    const task = await tasksOf().find(taskId);
    if (done === (task.doneAt !== null)) {
      return;
    }
    const others = done
      ? await prepareNext(task, now)
      : (await findNext(task)).map(next => next.prepareDestroyPermanently());
    await database.batch(
      task.prepareUpdate(t => {
        t.doneAt = done ? now : null;
      }),
      ...others,
    );
  });
};

/** Puts tasks in the order given. */
export const reorderTasks = async (taskIds: readonly string[]): Promise<void> => {
  await database.write(async () => {
    const tasks = await tasksOf()
      .query(Q.where('id', Q.oneOf([...taskIds])))
      .fetch();
    // The places these tasks had, dealt out again in the new order: the rest of the list stays as it is.
    const places = tasks.map(task => task.sortOrder).sort((a, b) => a - b);
    await database.batch(
      tasks.map(task =>
        task.prepareUpdate(t => {
          t.sortOrder = places[taskIds.indexOf(task.id)] ?? t.sortOrder;
        }),
      ),
    );
  });
};

/** Deletes a task and its steps. The time spent on them stays, under its own title: it was still spent. */
export const deleteTask = async (taskId: string): Promise<void> => {
  await database.write(async () => {
    const task = await database.get<Task>('tasks').find(taskId);
    const steps = await stepsOf(taskId);
    const entries = await database
      .get<TimeEntry>('time_entries')
      .query(Q.where('task_id', Q.oneOf([taskId, ...steps.map(step => step.id)])))
      .fetch();
    await database.batch(
      task.prepareDestroyPermanently(),
      ...steps.map(step => step.prepareDestroyPermanently()),
      ...entries.map(entry =>
        entry.prepareUpdate(e => {
          e.taskId = null;
        }),
      ),
    );
  });
};

export const getTaskById = async (taskId: string): Promise<TaskData | null> => {
  const [task] = await database.get<Task>('tasks').query(Q.where('id', taskId)).fetch();
  return task ? toTaskData(task) : null;
};

/** A task's steps, in their order. */
export const getSteps = async (taskId: string): Promise<TaskData[]> =>
  (await stepsOf(taskId)).map(toTaskData).sort((a, b) => a.sortOrder - b.sortOrder);

/** Every task planned for a day from `from` to `to`, done ones too: what the calendar shows. */
export const getTasksPlanned = async (userId: string, from: IsoDay, to: IsoDay): Promise<TaskData[]> =>
  (
    await tasksOf()
      .query(
        Q.where('user_id', userId),
        Q.where('planned_day', Q.gte(from)),
        Q.where('planned_day', Q.lte(to)),
        Q.sortBy('sort_order', Q.asc),
      )
      .fetch()
  ).map(toTaskData);

/** The open tasks, and those ticked off since `doneSince` (epoch ms), in list order. */
export const getTasks = async (userId: string, doneSince: number): Promise<TaskData[]> => {
  const tasks = await database
    .get<Task>('tasks')
    .query(
      Q.where('user_id', userId),
      Q.or(Q.where('done_at', null), Q.where('done_at', Q.gte(doneSince))),
      Q.sortBy('sort_order', Q.asc),
    )
    .fetch();
  return tasks.map(toTaskData);
};
