import type {PlacedBlock} from './blocks';
import {momentOfMinute} from './blocks';
import {isKept, type HabitData, type HabitEntryData} from './habits';
import {daySpan, MINUTE_MS, overlapMs, type Span} from './time';
import type {IsoDay} from './types';
import {bitOf, hasWeekday, NO_DAYS, weekdayOf, type Weekday, type WeekdayBits} from './weekdays';

/**
 * The stretches of a week that are usually free, and a habit that would fit in each (Spent, stage 4).
 * Free means that neither a time block nor recorded time was there on most of the last weeks' days of
 * that name. Pure.
 */

/** A stretch of the day that is usually free, on the weekdays it is. */
export interface QuietTime {
  days: WeekdayBits;
  /** Minutes after midnight. */
  start: number;
  end: number;
}

const WEEK: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];
/** The day is looked at in steps of this many minutes. */
const STEP = 30;
/** Nights are free of records and not free: only between these minutes. */
const DAY_FROM = 7 * 60;
const DAY_TO = 22 * 60;
/** Shorter than this is a gap, not a free time. */
const LEAST = 30;
/** Longer than this is a day nobody recorded rather than a free one. */
const LONGEST = 5 * 60;
/** Days with records before anything is said: two weeks of them. */
const LEAST_DAYS = 14;
/** Of one weekday's days, this many at least, and this share of them free. */
const LEAST_OF_A_WEEKDAY = 2;
const USUALLY = 0.75;

/**
 * The quiet times of the week over `days` (whole past days, in order). A day with nothing recorded on
 * it is left out: it was not free, it was not written down.
 */
export const quietTimes = (
  entries: readonly Span[],
  blocks: readonly PlacedBlock[],
  days: readonly IsoDay[],
): QuietTime[] => {
  const recorded = days.filter(day => entries.some(entry => overlapMs(entry, daySpan(day)) > 0));
  const [first] = recorded;
  const last = recorded[recorded.length - 1];
  if (first === undefined || last === undefined || days.indexOf(last) - days.indexOf(first) + 1 < LEAST_DAYS) {
    return [];
  }
  const busy: Span[] = [...entries, ...blocks];
  const found = new Map<string, QuietTime>();
  for (const weekday of WEEK) {
    const own = recorded.filter(day => weekdayOf(day) === weekday);
    if (own.length < LEAST_OF_A_WEEKDAY) {
      continue;
    }
    const isFree = (minute: number): boolean => {
      const free = own.filter(day => {
        const step = {start: momentOfMinute(day, minute), end: momentOfMinute(day, minute + STEP)};
        // Up to five minutes at its edge do not fill a half hour.
        return busy.every(span => overlapMs(span, step) <= 5 * MINUTE_MS);
      });
      return free.length / own.length >= USUALLY;
    };
    let start: number | null = null;
    for (let minute = DAY_FROM; minute <= DAY_TO; minute += STEP) {
      if (minute < DAY_TO && isFree(minute)) {
        start ??= minute;
      } else if (start !== null) {
        if (minute - start >= LEAST && minute - start <= LONGEST) {
          const key = `${start} ${minute}`;
          const same = found.get(key);
          found.set(key, {days: (same?.days ?? NO_DAYS) + bitOf(weekday), start, end: minute});
        }
        start = null;
      }
    }
  }
  return [...found.values()];
};

/** A habit put to a quiet time. */
export interface QuietSuggestion extends QuietTime {
  habitId: string;
  title: string;
  /** How long the habit takes; 0 when it was not said. */
  minutes: number;
}

/** "Not this habit at this time": the habit and the minute that was turned down. */
export interface Dismissal {
  habitId: string;
  start: number;
}

/** Another start this near is the same suggestion, a little later. */
const SAME_TIME = 90;
/** A habit that did not say how long it takes is given this much. */
const SOME_MINUTES = 15;
const MOST_SUGGESTIONS = 3;

const countDays = (days: WeekdayBits): number => WEEK.filter(weekday => hasWeekday(days, weekday)).length;

/**
 * One habit for each quiet time: those without a reminder, the one kept on the fewest days first, at
 * the time that is free on the most days. A habit of doing less of something needs no time.
 */
export const quietSuggestions = (
  quiet: readonly QuietTime[],
  habits: readonly HabitData[],
  entries: readonly HabitEntryData[],
  dismissed: readonly Dismissal[],
): QuietSuggestion[] => {
  const keptDays = (habit: HabitData): number =>
    entries.filter(entry => entry.habitId === habit.id && isKept(habit, entry)).length;
  const waiting = habits
    .filter(
      habit =>
        habit.archivedAt === null &&
        habit.reminderMinute === null &&
        !(habit.kind === 'number' && habit.targetKind === 'atMost'),
    )
    .map(habit => ({habit, kept: keptDays(habit)}))
    .sort((a, b) => a.kept - b.kept || a.habit.sortOrder - b.habit.sortOrder);
  // A time with a habit's reminder in it is spoken for: one habit to a quiet time.
  const spokenFor = (time: QuietTime): boolean =>
    habits.some(
      habit =>
        habit.archivedAt === null &&
        habit.reminderMinute !== null &&
        habit.reminderMinute >= time.start &&
        habit.reminderMinute < time.end &&
        WEEK.some(weekday => hasWeekday(habit.reminderDays, weekday) && hasWeekday(time.days, weekday)),
    );
  const times = quiet
    .filter(time => !spokenFor(time))
    .sort((a, b) => countDays(b.days) - countDays(a.days) || b.end - b.start - (a.end - a.start) || a.start - b.start);
  const suggestions: QuietSuggestion[] = [];
  for (const {habit} of waiting) {
    const time = times.find(
      one =>
        one.end - one.start >= (habit.takesMinutes || SOME_MINUTES) &&
        !dismissed.some(no => no.habitId === habit.id && Math.abs(no.start - one.start) <= SAME_TIME) &&
        !suggestions.some(taken => taken.start === one.start && taken.days === one.days),
    );
    if (time) {
      suggestions.push({...time, habitId: habit.id, title: habit.title, minutes: habit.takesMinutes});
    }
  }
  return suggestions.slice(0, MOST_SUGGESTIONS);
};

/** The dismissals as one stored line, and back. */
export const readDismissals = (stored: string | null): Dismissal[] =>
  (stored ?? '').split(' ').flatMap(one => {
    const [habitId, start] = one.split('@');
    return habitId && start && /^\d+$/.test(start) ? [{habitId, start: Number(start)}] : [];
  });

export const writeDismissals = (dismissals: readonly Dismissal[]): string =>
  dismissals.map(({habitId, start}) => `${habitId}@${start}`).join(' ');
