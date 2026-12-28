/* eslint-disable no-bitwise -- a set of weekdays is one number, a bit each */
import type {IsoDay} from './types';

/**
 * Weekdays as one number: Sunday 1, Monday 2, Tuesday 4 … Saturday 64, added up. How the schedule,
 * the habits' reminders and the tasks' repeats store theirs.
 */
export type WeekdayBits = number;

/** 0 is Sunday, as in Date.getDay(). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const NO_DAYS: WeekdayBits = 0;
export const EVERY_DAY: WeekdayBits = 127;
export const WORK_DAYS: WeekdayBits = 62;
export const WEEKEND: WeekdayBits = 65;

export const bitOf = (weekday: Weekday): WeekdayBits => 1 << weekday;

/** The weekday of a day key, whatever the phone's time zone. */
export const weekdayOf = (day: IsoDay): Weekday => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date)).getUTCDay() as Weekday; // getUTCDay is 0 to 6
};

export const hasWeekday = (bits: WeekdayBits, weekday: Weekday): boolean => (bits & bitOf(weekday)) !== 0;

/** Whether `day` falls on one of the weekdays. */
export const fallsOn = (bits: WeekdayBits, day: IsoDay): boolean => hasWeekday(bits, weekdayOf(day));

export const toggleWeekday = (bits: WeekdayBits, weekday: Weekday): WeekdayBits => bits ^ bitOf(weekday);

/** The seven weekdays in the order the user's week runs, from `first`. */
export const weekFrom = (first: Weekday): Weekday[] => Array.from({length: 7}, (_, i) => ((first + i) % 7) as Weekday); // a remainder of 7
