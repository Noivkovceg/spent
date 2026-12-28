import type {GoalKind, MonthGoalData, TimeGoalData} from './goals';
import type {Bound} from './habits';
import type {Period} from './period';
import {netSpent} from './periodMath';
import {coveredMs, daySpan, MINUTE_MS, overlapMs, spanOf, type Span, type TimeEntryData} from './time';
import {reportPeriod} from './timeReport';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';

/**
 * How a goal is going: what it is about, how much of it there has been, and whether the pace is
 * enough. The same rules for a week's time goals and a month's goals. Pure.
 */

/** What a goal is about: one title, or a whole category when there is no title. */
export interface GoalSubject {
  title: string;
  categoryId: string | null;
}

/** Whether a payment, a refund or a stretch of time belongs to what the goal is about. */
export const isAbout = (subject: GoalSubject, row: {title: string; categoryId: string | null}): boolean =>
  subject.title === ''
    ? subject.categoryId !== null && row.categoryId === subject.categoryId
    : titleKey(row.title) === titleKey(subject.title);

interface PaidRow {
  title: string;
  categoryId: string | null;
  amount: number;
}

/** What there was of a subject in a stretch of days. */
export interface SubjectFacts {
  /** Paid for it, less what came back. */
  spent: number;
  /**
   * How many times: the payments or the timed sessions, whichever are more. A timed taxi ride is also
   * paid for, and it is one ride.
   */
  times: number;
  /** The time it took, in ms; two sessions at once count once. */
  ms: number;
}

/** The part of the entries inside `window`, covered once. */
const coveredIn = (entries: readonly TimeEntryData[], window: Span, now: number): number =>
  coveredMs(
    entries
      .map(entry => spanOf(entry, now))
      .filter(span => overlapMs(span, window) > 0)
      .map(span => ({start: Math.max(span.start, window.start), end: Math.min(span.end, window.end)})),
  );

/** Counts a subject up from the period's rows. `payments` and `refunds` are the period's own; entries may reach out of it. */
export const subjectFacts = (
  subject: GoalSubject,
  rows: {payments: readonly PaidRow[]; refunds: readonly PaidRow[]; entries: readonly TimeEntryData[]},
  window: Span,
  now: number,
): SubjectFacts => {
  const paid = rows.payments.filter(row => isAbout(subject, row));
  const timed = rows.entries.filter(entry => isAbout(subject, entry) && overlapMs(spanOf(entry, now), window) > 0);
  return {
    spent: netSpent(
      paid,
      rows.refunds.filter(row => isAbout(subject, row)),
    ),
    times: Math.max(paid.length, timed.length),
    ms: coveredIn(timed, window, now),
  };
};

/**
 * `kept` and `missed` are settled; `onPace` and `offPace` can still change. `open` is a goal nobody
 * can measure yet: own words not ticked off, or a habit with nothing noted.
 */
export type Standing = 'kept' | 'missed' | 'onPace' | 'offPace' | 'open';

/** Before this much of the stretch has passed, one busy day says nothing about its pace. */
const TOO_EARLY = 0.15;

/** Where a figure stands against its goal when `passed` (0 to 1) of the stretch is over. */
export const standingOf = (goal: {direction: Bound; target: number}, value: number, passed: number): Standing => {
  if (goal.direction === 'atMost') {
    if (value > goal.target) {
      return 'missed';
    }
    if (passed >= 1) {
      return 'kept';
    }
    return passed < TOO_EARLY || value / passed <= goal.target ? 'onPace' : 'offPace';
  }
  if (value >= goal.target) {
    return 'kept';
  }
  if (passed >= 1) {
    return 'missed';
  }
  return passed < TOO_EARLY || value / passed >= goal.target ? 'onPace' : 'offPace';
};

/** A month goal's figure in its own measure: money, times, minutes or percent. Null when there is none. */
export const goalValue = (kind: GoalKind, facts: SubjectFacts, habitShare: number | null): number | null => {
  switch (kind) {
    case 'money':
      return facts.spent;
    case 'count':
      return facts.times;
    case 'time':
      return Math.round(facts.ms / MINUTE_MS);
    case 'habit':
      return habitShare === null ? null : Math.round(habitShare * 100);
    case 'words':
      return null;
  }
};

/** Where a month's goal stands. A habit's share is of the days so far, so only the month's end settles it. */
export const monthGoalStanding = (
  goal: Pick<MonthGoalData, 'kind' | 'direction' | 'target' | 'doneAt'>,
  value: number | null,
  passed: number,
): Standing => {
  if (goal.kind === 'words') {
    return goal.doneAt !== null ? 'kept' : passed >= 1 ? 'missed' : 'open';
  }
  if (value === null) {
    return 'open';
  }
  if (goal.kind === 'habit') {
    const enough = goal.direction === 'atLeast' ? value >= goal.target : value <= goal.target;
    return passed >= 1 ? (enough ? 'kept' : 'missed') : enough ? 'onPace' : 'offPace';
  }
  return standingOf(goal, value, passed);
};

/** How much of a window is over, 0 to 1. */
export const passedOf = (window: Span, now: number): number =>
  Math.min(1, Math.max(0, (now - window.start) / (window.end - window.start)));

/** The moments a period runs between. */
export const windowOf = (period: Period): Span => ({
  start: daySpan(period.start).start,
  end: daySpan(period.next).start,
});

/** The user's weeks that have a day in `period`, whole, in order. */
export const weeksOver = (period: Period, weekOffset: number): Period[] => {
  const weeks: Period[] = [];
  let day: IsoDay = period.start;
  while (day < period.next) {
    const week = reportPeriod('week', 0, day, {weekOffset, monthStartDay: 1}).period;
    weeks.push(week);
    day = week.next;
  }
  return weeks;
};

/** One week of a time goal. */
export interface GoalWeek {
  week: Period;
  minutes: number;
  standing: Standing;
}

/** A time goal's weeks, each with its time and how it stands. Weeks that have not begun are left out. */
export const goalWeeks = (
  goal: Pick<TimeGoalData, 'title' | 'categoryId' | 'kind' | 'minutes'>,
  entries: readonly TimeEntryData[],
  weeks: readonly Period[],
  now: number,
): GoalWeek[] => {
  const mine = entries.filter(entry => isAbout(goal, entry));
  return weeks
    .map(week => ({week, window: windowOf(week)}))
    .filter(({window}) => window.start <= now)
    .map(({week, window}) => {
      const minutes = Math.round(coveredIn(mine, window, now) / MINUTE_MS);
      return {
        week,
        minutes,
        standing: standingOf({direction: goal.kind, target: goal.minutes}, minutes, passedOf(window, now)),
      };
    });
};

/** A round figure with two digits that count: 1 237 is 1 200, 86.4 is 86, 0.37 stays 0.37. */
const roundish = (value: number): number => {
  if (value <= 0) {
    return 0;
  }
  const step = 10 ** (Math.floor(Math.log10(value)) - 1);
  return step >= 1 ? Math.round(value / step) * step : Number((Math.round(value / step) * step).toFixed(2));
};

/** What a new goal starts from, before the user changes it: clearly different from last time, and within reach. */
export const startingTarget = (kind: GoalKind, direction: Bound, baseline: number): number => {
  const less = direction === 'atMost';
  switch (kind) {
    case 'money':
      return roundish(baseline * (less ? 0.8 : 1.2));
    case 'count':
      return less ? Math.floor(baseline * 0.6) : Math.max(baseline + 1, Math.round(baseline * 1.3), 4);
    case 'time': {
      // Minutes, in whole hours.
      const hours = (baseline / 60) * (less ? 0.75 : 1.25);
      return Math.max(1, less ? Math.floor(hours) : Math.ceil(hours)) * 60;
    }
    case 'habit':
      return Math.min(100, Math.max(50, Math.ceil((baseline + 15) / 10) * 10));
    case 'words':
      return 0;
  }
};

/** What reaching a goal leaves in the pocket next to last time; null when it is not about spending less. */
export const goalSaving = (
  goal: {kind: GoalKind; direction: Bound; target: number},
  last: Pick<SubjectFacts, 'spent' | 'times'>,
): number | null => {
  if (goal.direction !== 'atMost' || last.spent <= 0) {
    return null;
  }
  const saved =
    goal.kind === 'money'
      ? last.spent - goal.target
      : goal.kind === 'count' && last.times > 0
        ? (last.spent / last.times) * (last.times - goal.target)
        : 0;
  return saved > 0 ? saved : null;
};
