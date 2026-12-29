import {toDayKey} from './dates';
import type {GoalKind, MonthGoalData, TimeGoalData} from './goals';
import {keptShare, type Bound, type HabitData, type HabitEntryData} from './habits';
import {daysOf, type Period} from './period';
import {netSpent} from './periodMath';
import {coveredMs, daySpan, MINUTE_MS, overlapMs, spanOf, type Span, type TimeEntryData} from './time';
import {reportPeriod} from './timeReport';
import {screenPerDay, type ScreenDay} from './screenTime';
import {groupTitles, titleCovers, wordsKey} from './titleGroups';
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

/**
 * Whether a payment, a refund or a stretch of time belongs to what the goal is about: everything in its
 * category, or every title that is or begins with its own ("Taxi to the market" is a taxi).
 */
export const isAbout = (subject: GoalSubject, row: {title: string; categoryId: string | null}): boolean =>
  subject.title === ''
    ? subject.categoryId !== null && row.categoryId === subject.categoryId
    : titleCovers(subject.title, row.title);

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
/** A pace this close to the goal's is the goal's: 5 of 8 with 12 days left is no reason to warn. */
const CLOSE = 0.05;

/** Where a figure stands against its goal when `passed` (0 to 1) of the stretch is over. @internal test */
export const standingOf = (goal: {direction: Bound; target: number}, value: number, passed: number): Standing => {
  if (goal.direction === 'atMost') {
    if (value > goal.target) {
      return 'missed';
    }
    if (passed >= 1) {
      return 'kept';
    }
    return passed < TOO_EARLY || value / passed <= goal.target * (1 + CLOSE) ? 'onPace' : 'offPace';
  }
  if (value >= goal.target) {
    return 'kept';
  }
  if (passed >= 1) {
    return 'missed';
  }
  return passed < TOO_EARLY || value / passed >= goal.target * (1 - CLOSE) ? 'onPace' : 'offPace';
};

/**
 * A month goal's figure in its own measure: money, times, minutes or percent. Null when there is none.
 * The phone's is an average (domain/screenTime). @internal test
 */
export const goalValue = (
  kind: Exclude<GoalKind, 'screen'>,
  facts: SubjectFacts,
  habitShare: number | null,
): number | null => {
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

/**
 * Where a month's goal stands. A habit's share and the phone's average are of the days so far, so only the
 * month's end settles them. @internal test
 */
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
  if (goal.kind === 'habit' || goal.kind === 'screen') {
    const enough = goal.direction === 'atLeast' ? value >= goal.target : value <= goal.target;
    return passed >= 1 ? (enough ? 'kept' : 'missed') : enough ? 'onPace' : 'offPace';
  }
  return standingOf(goal, value, passed);
};

/**
 * The days of a period a habit is asked about by `today`: from the day it was first noted, so one
 * begun on the 20th is not held to the days before. `entries` are the habit's own, and may reach
 * back before the period.
 */
export const askedDays = (entries: readonly Pick<HabitEntryData, 'day'>[], period: Period, today: string): IsoDay[] => {
  const first = entries.reduce<string | null>(
    (day, entry) => (day === null || entry.day < day ? entry.day : day),
    null,
  );
  return first === null ? [] : daysOf(period).filter(day => day >= first && day <= today);
};

/** How much of a window is over, 0 to 1. @internal test */
export const passedOf = (window: Span, now: number): number =>
  Math.min(1, Math.max(0, (now - window.start) / (window.end - window.start)));

/** The moments a period runs between. */
export const windowOf = (period: Period): Span => ({
  start: daySpan(period.start).start,
  end: daySpan(period.next).start,
});

/** What the month goals are measured by. Payments and refunds are the month's own; entries of both kinds may reach out of it. */
export interface GoalRows {
  payments: readonly PaidRow[];
  refunds: readonly PaidRow[];
  entries: readonly TimeEntryData[];
  habits: readonly HabitData[];
  habitEntries: readonly HabitEntryData[];
  /** The month's days of screen time. */
  screen: readonly ScreenDay[];
}

/** A month's goal with how far it is. */
export interface GoalNow {
  goal: MonthGoalData;
  /** The habit it is about, by name; '' for another goal. */
  habit: string;
  value: number | null;
  standing: Standing;
  /** The month is over: the standing is how it turned out. */
  over: boolean;
}

/** How each goal of a month stands. */
export const goalsNow = (goals: readonly MonthGoalData[], rows: GoalRows, period: Period, now: number): GoalNow[] => {
  const window = windowOf(period);
  const passed = passedOf(window, now);
  const today = toDayKey(new Date(now));
  return goals.map(goal => {
    const habit = rows.habits.find(one => one.id === goal.habitId);
    const noted = habit ? rows.habitEntries.filter(entry => entry.habitId === habit.id) : [];
    // Today counts once something is noted: until then it can still be kept.
    const asked = askedDays(noted, period, today).filter(
      day => day < today || noted.some(entry => entry.day === today),
    );
    const share = habit ? keptShare(habit, noted, asked) : null;
    const screenMs = goal.kind === 'screen' ? screenPerDay(rows.screen, goal.title, today) : null;
    const value =
      goal.kind === 'screen'
        ? screenMs === null
          ? null
          : Math.round(screenMs / MINUTE_MS)
        : goalValue(goal.kind, subjectFacts(goal, rows, window, now), share);
    return {
      goal,
      habit: habit?.title ?? (goal.kind === 'habit' ? goal.title : ''),
      value,
      standing: monthGoalStanding(goal, value, passed),
      over: passed >= 1,
    };
  });
};

/** The length of a goal's bar, 0 to 1. */
export const goalShare = (target: number, value: number): number =>
  target > 0 ? Math.min(1, Math.max(0, value / target)) : value > 0 ? 1 : 0;

/**
 * The things there was most of in a month, by name: what a new goal is probably about. Titles that go
 * together ("Taxi to the market", "Taxi to the office") are offered as one, "Taxi", and after it on their own.
 */
export const commonTitles = (
  kind: 'money' | 'count' | 'time',
  rows: Pick<GoalRows, 'payments' | 'entries'>,
  window: Span,
  now: number,
  limit: number,
): string[] => {
  const sized =
    kind === 'time'
      ? rows.entries.map(entry => ({row: entry, size: overlapMs(spanOf(entry, now), window)}))
      : rows.payments.map(payment => ({row: payment, size: kind === 'money' ? payment.amount : 1}));
  const counted = sized.filter(({row, size}) => row.title.trim() !== '' && size > 0);
  const groupOf = groupTitles(counted.map(({row}) => row));
  const found = new Map<string, {title: string; size: number}>();
  const add = (title: string, size: number) => {
    const key = wordsKey(title);
    const known = found.get(key);
    found.set(key, {title: known?.title ?? title, size: (known?.size ?? 0) + size});
  };
  for (const {row, size} of counted) {
    const own = row.title.trim();
    const {key, name} = groupOf(own);
    add(own, size);
    if (key !== wordsKey(own)) {
      add(name, size);
    }
  }
  return [...found.values()]
    .sort((a, b) => b.size - a.size || (a.title < b.title ? -1 : 1))
    .slice(0, limit)
    .map(one => one.title);
};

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
  /** The week has ended: the standing is how it turned out. */
  over: boolean;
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
      const passed = passedOf(window, now);
      return {
        week,
        minutes,
        standing: standingOf({direction: goal.kind, target: goal.minutes}, minutes, passed),
        over: passed >= 1,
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

/**
 * Which way a new goal points before the user says so: money and times are cut down, unless there was
 * nothing to cut; time that grew is held back, and time that shrank is won back.
 */
export const startingDirection = (kind: GoalKind, last: number, before: number): Bound => {
  switch (kind) {
    case 'money':
      return 'atMost';
    case 'count':
      return last > 0 ? 'atMost' : 'atLeast';
    case 'time':
      return last > before ? 'atMost' : 'atLeast';
    case 'screen':
      return 'atMost';
    case 'habit':
    case 'words':
      return 'atLeast';
  }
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
    case 'screen': {
      // Minutes a day, in whole quarters of an hour.
      const quarters = (baseline / SCREEN_STEP) * (less ? 0.8 : 1.2);
      return Math.max(1, less ? Math.floor(quarters) : Math.ceil(quarters)) * SCREEN_STEP;
    }
    case 'habit':
      return Math.min(100, Math.max(50, Math.ceil((baseline + 15) / 10) * 10));
    case 'words':
      return 0;
  }
};

/** The largest target the plus button goes to, by kind; money is typed. */
const MOST_TARGET = {count: 999, time: 744 * 60, habit: 100, screen: 24 * 60} as const;
/** A goal for the phone moves by a quarter of an hour a day. */
const SCREEN_STEP = 15;
const STEP = {count: 1, time: 60, habit: 10, screen: SCREEN_STEP} as const;

/**
 * The next target up or down: one time, one hour, ten percent, a quarter of an hour a day; larger steps once
 * the figure is large.
 * It stays within what makes sense, and "at least nothing" is no goal.
 */
export const steppedTarget = (kind: keyof typeof STEP, direction: Bound, target: number, by: -1 | 1): number => {
  const unit = STEP[kind];
  const large = kind === 'habit' || kind === 'screen' ? Infinity : 20 * unit;
  const step = (by > 0 ? target >= large : target > large) ? 5 * unit : unit;
  // Onto the next whole step: 33 hours and five more is 35.
  const next = by > 0 ? (Math.floor(target / step) + 1) * step : (Math.ceil(target / step) - 1) * step;
  const least = kind === 'count' && direction === 'atMost' ? 0 : unit;
  return Math.min(MOST_TARGET[kind], Math.max(least, next));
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
