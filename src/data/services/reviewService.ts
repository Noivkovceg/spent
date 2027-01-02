import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';
import type {HabitEntry} from '../database/models/HabitEntry';
import type {MonthReview} from '../database/models/MonthReview';
import type {Task} from '../database/models/Task';
import type {TimeEntry} from '../database/models/TimeEntry';
import {getBlockRules, getBlocks} from './blockService';
import {getAllExpensesByMonth} from './expenseService';
import {getTimeGoals} from './goalService';
import {getHabitEntries, getHabits} from './habitService';
import {getIncomesByMonth} from './incomeService';
import {getRefundRowsByMonth} from './refundService';
import {getScreenDays} from './screenTimeService';
import {getEntriesIn} from './timeService';
import {windowOf} from '../../domain/goalProgress';
import type {DayRows} from '../../domain/goTogether';
import {lookBack} from '../../domain/habitDays';
import type {ReviewRows} from '../../domain/monthFindings';
import {shiftIsoDay} from '../../domain/dates';
import {lastDayOf, type Period} from '../../domain/period';
import type {Span, TimeEntryData} from '../../domain/time';
import type {YearRows} from '../../domain/yearReview';
import type {TaskProgress} from '../../domain/taskGroups';

/** What the monthly review, its goals and the to-do list read across tables. Nothing here writes. */

/** The time entries of tasks, only what a total needs. */
const entriesOfTasks = async (taskIds: readonly string[]): Promise<TimeEntryData[]> => {
  if (taskIds.length === 0) {
    return [];
  }
  const entries = await database
    .get<TimeEntry>('time_entries')
    .query(Q.where('task_id', Q.oneOf([...taskIds])))
    .fetch();
  return entries.map(entry => ({
    id: entry.id,
    userId: entry.userId,
    taskId: entry.taskId || null,
    title: entry.title,
    categoryId: entry.categoryId || null,
    startAt: entry.startAt,
    endAt: entry.endAt ?? null,
  }));
};

/** Tasks ticked off in a stretch of time that said how long they should take. */
const plannedTasksDone = async (userId: string, window: Span): Promise<ReviewRows['tasks']> =>
  (
    await database
      .get<Task>('tasks')
      .query(
        Q.where('user_id', userId),
        Q.where('done_at', Q.gte(window.start)),
        Q.where('done_at', Q.lt(window.end)),
        Q.where('minutes', Q.notEq(null)),
      )
      .fetch()
  ).map(task => ({id: task.id, title: task.title, minutes: task.minutes ?? null}));

/** Everything the review of `month` is worked out from: its rows, and those of the month before. */
export const getReviewRows = async (userId: string, month: Period, before: Period): Promise<ReviewRows> => {
  const both: Period = {start: before.start, next: month.next};
  const last = lastDayOf(month);
  const [expenses, refunds, entries, rules, blocks, tasks, habits, habitEntries, timeGoals, screen] = await Promise.all(
    [
      getAllExpensesByMonth(userId, both),
      getRefundRowsByMonth(userId, both),
      getEntriesIn(userId, windowOf(both)),
      getBlockRules(userId),
      getBlocks(userId, month.start, last),
      plannedTasksDone(userId, windowOf(month)),
      getHabits(userId),
      getHabitEntries(userId, before.start, last),
      getTimeGoals(userId),
      getScreenDays(userId, both),
    ],
  );
  return {
    payments: expenses.map(expense => ({
      title: expense.title,
      amount: expense.amount,
      categoryId: expense.categoryId,
      date: expense.date,
      timeEntryId: expense.timeEntryId ?? null,
      recurring: Boolean(expense.recurringId),
    })),
    refunds,
    entries,
    rules,
    blocks,
    tasks,
    taskEntries: await entriesOfTasks(tasks.map(task => task.id)),
    habits,
    habitEntries,
    timeGoals,
    screen,
  };
};

/**
 * The same for a week and the one before it. Habits are read further back: what was done before a week
 * can decide how its first days read.
 */
export const getWeekRows = async (userId: string, week: Period, before: Period): Promise<ReviewRows> => {
  const rows = await getReviewRows(userId, week, before);
  const reach = Math.max(0, ...rows.habits.map(lookBack));
  return {
    ...rows,
    habitEntries: await getHabitEntries(userId, shiftIsoDay(before.start, -reach), lastDayOf(week)),
  };
};

/** What the stats widgets count: money, time and habits over two weeks, this one and the one before. */
export const getWeekStatRows = async (userId: string, both: Period) => {
  const [payments, refunds, entries, habits] = await Promise.all([
    getAllExpensesByMonth(userId, both),
    getRefundRowsByMonth(userId, both),
    getEntriesIn(userId, windowOf(both)),
    getHabits(userId),
  ]);
  const reach = Math.max(0, ...habits.map(lookBack));
  const habitEntries =
    habits.length === 0 ? [] : await getHabitEntries(userId, shiftIsoDay(both.start, -reach), lastDayOf(both));
  return {payments, refunds, entries, habits, habitEntries};
};

/** A habit's entries are read from this many days before a month, to know whether it had begun by then. */
const HABIT_LOOK_BACK = 31;

const readDayRows = async (userId: string, period: Period) => {
  const [payments, refunds, entries, habits, habitEntries, screen] = await Promise.all([
    getAllExpensesByMonth(userId, period),
    getRefundRowsByMonth(userId, period),
    getEntriesIn(userId, windowOf(period)),
    // Given up ones too: a goal about one keeps its name.
    getHabits(userId, true),
    getHabitEntries(userId, shiftIsoDay(period.start, -HABIT_LOOK_BACK), lastDayOf(period)),
    getScreenDays(userId, period),
  ]);
  return {payments, refunds, entries, habits, habitEntries, screen};
};

/** What the goals of a month are measured by. */
export const getGoalRows = (userId: string, period: Period): Promise<DayRows> => readDayRows(userId, period);

/** What one figure of Stats, or a whole year, is worked out from: the same, and the money that came in. */
export const getFigureRows = async (userId: string, period: Period): Promise<YearRows> => {
  const [rows, incomes] = await Promise.all([readDayRows(userId, period), getIncomesByMonth(userId, period)]);
  return {...rows, incomes};
};

/** How much a month holds: whether there is anything to look back on. */
export const getMonthCounts = async (
  userId: string,
  period: Period,
): Promise<{payments: number; entries: number; habitDays: number}> => {
  const window = windowOf(period);
  const [payments, entries, habitDays] = await Promise.all([
    database
      .get('expenses')
      .query(Q.where('user_id', userId), Q.where('date', Q.gte(period.start)), Q.where('date', Q.lt(period.next)))
      .fetchCount(),
    database
      .get('time_entries')
      .query(
        Q.where('user_id', userId),
        Q.where('start_at', Q.gte(window.start)),
        Q.where('start_at', Q.lt(window.end)),
      )
      .fetchCount(),
    database
      .get<HabitEntry>('habit_entries')
      .query(Q.where('user_id', userId), Q.where('day', Q.gte(period.start)), Q.where('day', Q.lt(period.next)))
      .fetchCount(),
  ]);
  return {payments, entries, habitDays};
};

/** The months whose review is finished, the latest first. */
export const getFinishedMonths = async (userId: string): Promise<string[]> =>
  (
    await database
      .get<MonthReview>('month_reviews')
      .query(Q.where('user_id', userId), Q.where('finished_at', Q.notEq(null)), Q.sortBy('month', Q.desc))
      .fetch()
  ).map(review => review.month);

/** How far each of the tasks is: its steps, and the time spent on it and on them. Tasks with neither are left out. */
export const getTaskProgress = async (
  taskIds: readonly string[],
): Promise<Map<string, Omit<TaskProgress, 'usedMs'> & {spans: TimeEntryData[]}>> => {
  if (taskIds.length === 0) {
    return new Map();
  }
  const steps = await database
    .get<Task>('tasks')
    .query(Q.where('parent_id', Q.oneOf([...taskIds])))
    .fetch();
  const taskOf = new Map(steps.map(step => [step.id, step.parentId ?? '']));
  const entries = await entriesOfTasks([...taskIds, ...taskOf.keys()]);
  const progress = new Map<string, Omit<TaskProgress, 'usedMs'> & {spans: TimeEntryData[]}>();
  const of = (taskId: string) => {
    const known = progress.get(taskId) ?? {stepsDone: 0, steps: 0, spans: []};
    progress.set(taskId, known);
    return known;
  };
  for (const step of steps) {
    const own = of(step.parentId ?? '');
    own.steps++;
    own.stepsDone += step.doneAt ? 1 : 0;
  }
  for (const entry of entries) {
    of(taskOf.get(entry.taskId ?? '') ?? entry.taskId ?? '').spans.push(entry);
  }
  return progress;
};
