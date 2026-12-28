import type {IsoDay} from './types';
import type {WeekdayBits} from './weekdays';

/** Habits (schema v8), after Loop Habit Tracker: how often, a strength score, and a tick a day. */

export const HABIT_KINDS = ['yesNo', 'number'] as const;
export type HabitKind = (typeof HABIT_KINDS)[number];

/** Whether a figure is the least there should be, or the most. */
export const BOUNDS = ['atLeast', 'atMost'] as const;
export type Bound = (typeof BOUNDS)[number];

export const HABIT_STATES = ['done', 'missed', 'skipped'] as const;
export type HabitState = (typeof HABIT_STATES)[number];

/** Who said so. A timer never overwrites what was said by hand. */
export const HABIT_SOURCES = ['hand', 'timer', 'import'] as const;
export type HabitSource = (typeof HABIT_SOURCES)[number];

/** Which timed sessions tick a habit: none, one with its title, or one in its category. */
export const TIMER_LINKS = ['none', 'title', 'category'] as const;
export type TimerLink = (typeof TIMER_LINKS)[number];

export interface HabitData {
  id: string;
  userId: string;
  title: string;
  question: string;
  note: string;
  kind: HabitKind;
  unit: string;
  target: number;
  targetKind: Bound;
  /** `times` in every `perDays` days. */
  times: number;
  perDays: number;
  categoryId: string | null;
  icon: string | null;
  color: string;
  /** Minutes after local midnight, or null for no reminder. */
  reminderMinute: number | null;
  reminderDays: WeekdayBits;
  timerBy: TimerLink;
  /** For 'title': the timer's title; '' means the habit's own. */
  timerTitle: string;
  timerMinutes: number;
  takesMinutes: number;
  archivedAt: number | null;
  sortOrder: number;
}

export interface HabitEntryData {
  id: string;
  habitId: string;
  day: IsoDay;
  state: HabitState;
  value: number;
  source: HabitSource;
  note: string;
}

/** Whether a day's entry keeps the habit: done, and for a number enough of it (or not too much). */
export const isKept = (
  habit: Pick<HabitData, 'kind' | 'target' | 'targetKind'>,
  entry: Pick<HabitEntryData, 'state' | 'value'> | undefined,
): boolean => {
  if (entry?.state !== 'done') {
    return false;
  }
  if (habit.kind === 'yesNo') {
    return true;
  }
  return habit.targetKind === 'atLeast' ? entry.value >= habit.target : entry.value <= habit.target;
};

/**
 * How much of what a habit asks for was kept over `days`, 0 to 1: "3 times in 7 days" kept 6 times in
 * 28 days is a half. A number wanted over several days ("10 km in 7 days") goes by its sum, whichever
 * days it came on. A skipped day asks for nothing. Null when nothing was asked.
 */
export const keptShare = (
  habit: Pick<HabitData, 'kind' | 'target' | 'targetKind' | 'times' | 'perDays'>,
  entries: readonly Pick<HabitEntryData, 'day' | 'state' | 'value'>[],
  days: readonly IsoDay[],
): number | null => {
  const byDay = new Map(entries.map(entry => [entry.day, entry]));
  const counted = days.filter(day => byDay.get(day)?.state !== 'skipped');
  if (counted.length === 0) {
    return null;
  }
  const asked = (counted.length * habit.times) / habit.perDays;
  if (habit.kind === 'number' && habit.perDays > 1 && habit.target > 0) {
    const done = counted.map(day => byDay.get(day)).filter(entry => entry?.state === 'done');
    const reached = done.reduce((sum, entry) => sum + (entry?.value ?? 0), 0) / (asked * habit.target);
    // Nothing said is nothing kept, also under a limit; over the limit it falls to none at twice the limit.
    const share = habit.targetKind === 'atLeast' ? reached : done.length === 0 ? 0 : 2 - reached;
    return Math.min(1, Math.max(0, share));
  }
  return Math.min(1, counted.filter(day => isKept(habit, byDay.get(day))).length / asked);
};
