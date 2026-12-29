import {shiftIsoDay, toDayKey} from './dates';
import {habitDays, markOn} from './habitDays';
import type {HabitData, HabitEntryData} from './habits';
import {onDay, spendingOf} from './periodMath';
import {daysOf, periodHas, type Period} from './period';
import {coveredMs, daySpan, overlapMs, spanOf, type TimeEntryData} from './time';
import {timeReport, weekOf, type ReportPeriod} from './timeReport';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';

/**
 * This week for the stats widgets (Spent): what each day came to, what the week before had come to by the
 * same day, and what the most of it was. The figures follow the rules of the pages they stand for: spending
 * less refunds, time as the clock counts it, habits as their own page counts what was done. Pure.
 */

export interface WeekStat {
  /** The week's seven days, in order; those still to come are 0. */
  days: number[];
  /** What the week before had come to by the end of each of its days; null when it had nothing. */
  before: number[] | null;
}

export interface NamedAmount {
  title: string;
  amount: number;
}

export interface HabitWeek {
  id: string;
  title: string;
  /** How many days it was done on this week, today left out: a tick on the widget changes that one. */
  earlier: number;
  doneToday: boolean;
}

export interface WeekStats {
  week: Period;
  spent: WeekStat & {top: NamedAmount[]};
  ms: WeekStat & {top: NamedAmount[]};
  done: WeekStat & {habits: HabitWeek[]};
}

interface Dated {
  amount: number;
  date: string;
  /** What it is counted under, as it is shown. */
  category: string;
}

export interface WeekStatRows {
  payments: readonly Dated[];
  refunds: readonly Dated[];
  entries: readonly TimeEntryData[];
  habits: readonly HabitData[];
  habitEntries: readonly HabitEntryData[];
}

export interface WeekStatsAt {
  report: ReportPeriod;
  today: IsoDay;
  now: number;
  weekOffset: number;
}

/** The names a widget has room for. */
const TOP = 5;

const runningSum = (days: readonly number[]): number[] => {
  let sum = 0;
  return days.map(day => (sum += day));
};

const spentStat = ({payments, refunds}: WeekStatRows, week: Period, before: Period): WeekStats['spent'] => {
  const spentOn = (days: readonly IsoDay[]): number[] =>
    days.map(day => spendingOf(onDay(payments, day), onDay(refunds, day)).spent);
  const within = <T extends Dated>(rows: readonly T[], period: Period): T[] =>
    rows.filter(row => periodHas(period, toDayKey(row.date)));
  const [paid, back] = [within(payments, week), within(refunds, week)];
  const categories = [...new Set(paid.map(({category}) => category))];
  const of = (rows: readonly Dated[], category: string): Dated[] => rows.filter(row => row.category === category);
  return {
    days: spentOn(daysOf(week)),
    before:
      within(payments, before).length + within(refunds, before).length === 0
        ? null
        : runningSum(spentOn(daysOf(before))),
    top: categories
      .map(title => ({title, amount: spendingOf(of(paid, title), of(back, title)).spent}))
      .filter(({amount}) => amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, TOP),
  };
};

const timeStat = (
  entries: readonly TimeEntryData[],
  {report, today, now}: WeekStatsAt,
  before: Period,
): WeekStats['ms'] => {
  const time = timeReport({entries, paid: []}, report, today, now);
  // A stretch over midnight belongs to both days, so each day's end is counted up to, not added.
  const by = daysOf(before).map(day => {
    const span = {start: daySpan(before.start).start, end: daySpan(day).end};
    return coveredMs(
      entries
        .map(entry => spanOf(entry, now))
        .filter(own => overlapMs(own, span) > 0)
        .map(own => ({start: Math.max(own.start, span.start), end: Math.min(own.end, span.end)})),
    );
  });
  return {
    days: time.days.map(({ms}) => ms),
    before: (by[by.length - 1] ?? 0) === 0 ? null : by,
    // Time with no name yet is in the week's total; as the thing done most it would say nothing.
    top: time.activities
      .filter(({title}) => titleKey(title) !== '')
      .map(({title, ms}) => ({title, amount: ms}))
      .slice(0, TOP),
  };
};

const habitStat = (
  {habits, habitEntries}: WeekStatRows,
  week: Period,
  before: Period,
  today: IsoDay,
): WeekStats['done'] => {
  const known = habits.map(habit => ({
    habit,
    marks: habitDays(
      habit,
      habitEntries.filter(entry => entry.habitId === habit.id),
      today,
    ),
  }));
  const doneOn = (days: readonly IsoDay[]): number[] =>
    days.map(day => known.filter(({marks}) => markOn(marks, day) === 'done').length);
  const last = runningSum(doneOn(daysOf(before)));
  return {
    days: doneOn(daysOf(week)),
    before: (last[last.length - 1] ?? 0) === 0 ? null : last,
    habits: known
      .map(({habit, marks}) => ({
        id: habit.id,
        title: habit.title,
        earlier: daysOf(week).filter(day => day !== today && markOn(marks, day) === 'done').length,
        doneToday: markOn(marks, today) === 'done',
      }))
      // Sorting keeps the user's own order among those done as often.
      .sort((a, b) => b.earlier + Number(b.doneToday) - (a.earlier + Number(a.doneToday)))
      .slice(0, TOP),
  };
};

export const weekStats = (rows: WeekStatRows, at: WeekStatsAt): WeekStats => {
  const week = at.report.period;
  const before = weekOf(shiftIsoDay(week.start, -1), at.weekOffset);
  return {
    week,
    spent: spentStat(rows, week, before),
    ms: timeStat(rows.entries, at, before),
    done: habitStat(rows, week, before, at.today),
  };
};
