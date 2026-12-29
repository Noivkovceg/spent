import {momentOfMinute, placeBlocks, type BlockData, type BlockRuleData, type PlacedBlock} from './blocks';
import type {Payment} from './blockReport';
import type {DiaryEntry} from './diary';
import {momentOfDate} from './dayLayout';
import {toDayKey} from './dates';
import {netSpent} from './periodMath';
import {
  MINUTE_MS,
  coveredPerDay,
  daySpan,
  overlapMs,
  spanOf,
  type Span,
  type TaskData,
  type TimeEntryData,
} from './time';
import type {IsoDay} from './types';

/** Everything the calendar reads for a stretch of days. */
export interface CalendarRows {
  rules: readonly BlockRuleData[];
  blocks: readonly BlockData[];
  entries: readonly TimeEntryData[];
  /** The tasks planned for those days. */
  tasks: readonly TaskData[];
  expenses: readonly Payment[];
  refunds: ReadonlyArray<{date: string; amount: number}>;
  /** What was written in the diary about those days, in the order of the day. */
  diary: readonly DiaryEntry[];
}

/** Something that was done, or is planned, at its time. */
export type CalendarThing = Span & {key: string} & (
    {kind: 'entry'; entry: TimeEntryData} | {kind: 'task'; task: TaskData}
  );

export interface PlacedPayment {
  id: string;
  title: string;
  amount: number;
  at: number;
}

/** One day as the calendar shows it. */
export interface CalendarDay {
  day: IsoDay;
  /** The blocks as they were, or will be. */
  blocks: readonly PlacedBlock[];
  /** The blocks as an ordinary week has them, whatever was said about this day. */
  usual: readonly PlacedBlock[];
  /** What was timed. */
  done: readonly CalendarThing[];
  /** The tasks planned for a time. */
  plans: readonly CalendarThing[];
  /** The plans nothing was timed for yet: a timed one stands among `done` already. */
  open: readonly CalendarThing[];
  /** The day's tasks that name no time. */
  untimed: readonly TaskData[];
  /** In the order they were made. */
  payments: readonly PlacedPayment[];
  /** How many payments say no time of day. */
  timeless: number;
  /** The time covered by what was timed; two things at once count once. */
  timedMs: number;
  /** The day's spending, less what came back. */
  spent: number;
  /** What was written about it. */
  diary: readonly DiaryEntry[];
}

/** How long a task planned for a time is drawn when nobody said how long it takes. */
const TASK_MINUTES = 30;

/** One day out of the rows read for a stretch of days. */
export const calendarDay = (rows: CalendarRows, day: IsoDay, now: number): CalendarDay => {
  const window = daySpan(day);
  const entries = rows.entries.filter(entry => {
    const span = spanOf(entry, now);
    // One started this very moment has no length yet, and is there all the same.
    return overlapMs(span, window) > 0 || (span.start >= window.start && span.start < window.end);
  });
  const timed = new Set(entries.map(entry => entry.taskId));
  const tasks = rows.tasks.filter(task => task.plannedDay === day && task.parentId === null);
  const plans = tasks.flatMap((task): CalendarThing[] => {
    if (task.startMinute === null) {
      return [];
    }
    const start = momentOfMinute(day, task.startMinute);
    return [
      {kind: 'task', key: `task ${task.id}`, task, start, end: start + (task.minutes ?? TASK_MINUTES) * MINUTE_MS},
    ];
  });
  const paid = rows.expenses.filter(expense => toDayKey(expense.date) === day);
  const payments = paid
    .flatMap(({id, title, amount, date}) => {
      const at = momentOfDate(date);
      return at === null ? [] : [{id, title, amount, at}];
    })
    .sort((a, b) => a.at - b.at);
  return {
    day,
    blocks: placeBlocks(rows.rules, rows.blocks, [day]),
    usual: placeBlocks(rows.rules, [], [day]),
    done: entries.map(entry => ({kind: 'entry', key: `entry ${entry.id}`, entry, ...spanOf(entry, now)})),
    plans,
    open: plans.filter(plan => plan.kind === 'task' && !timed.has(plan.task.id)),
    untimed: tasks.filter(task => task.startMinute === null),
    payments,
    timeless: paid.length - payments.length,
    timedMs: coveredPerDay(entries, [day], now)[0] ?? 0,
    spent: netSpent(
      paid,
      rows.refunds.filter(refund => toDayKey(refund.date) === day),
    ),
    diary: rows.diary.filter(entry => entry.day === day),
  };
};
