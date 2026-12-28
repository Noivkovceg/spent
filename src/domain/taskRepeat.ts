import {shiftIsoDay} from './dates';
import {dayNumberIn, daysIn, periodFor, periodKeyOf, shiftPeriodKey} from './period';
import type {RepeatUnit} from './time';
import type {IsoDay} from './types';
import {bitOf, fallsOn, weekdayOf} from './weekdays';

/** When a repeating task comes round again (schema v8). Pure calendar arithmetic on 'YYYY-MM-DD' days. */
export interface TaskRepeat {
  /** Every so many. */
  every: number;
  unit: RepeatUnit;
  /** For 'week': the weekdays, as bits. For 'month' and 'year': the day of the month it is meant for, so the 31st comes back after February. */
  days: number | null;
}

/** `months` later, on the day meant or the month's last. */
const monthsOn = (day: IsoDay, months: number, meant: number): IsoDay => {
  const month = periodFor(shiftPeriodKey(periodKeyOf(day), months));
  return shiftIsoDay(month.start, Math.min(meant, daysIn(month)) - 1);
};

/** The day of the month a repeat is meant for when nobody said: the first day's own. */
export const meantDay = (day: IsoDay): number => dayNumberIn(periodFor(periodKeyOf(day)), day);

/** How many whole weeks (from Monday) lie between two days. */
const weeksBetween = (a: IsoDay, b: IsoDay): number => {
  const monday = (day: IsoDay): number => Date.parse(shiftIsoDay(day, -((weekdayOf(day) + 6) % 7)));
  return Math.round((monday(b) - monday(a)) / 604_800_000);
};

/** The first day the task falls on after both `from` (the day it was for) and `after` (the day it was done). */
export const nextTaskDay = (repeat: TaskRepeat, from: IsoDay, after: IsoDay): IsoDay => {
  const every = Math.max(1, Math.floor(repeat.every));
  const past = after > from ? after : from;
  if (repeat.unit === 'month' || repeat.unit === 'year') {
    const step = repeat.unit === 'year' ? every * 12 : every;
    const meant = repeat.days ?? meantDay(from);
    let count = 1;
    while (monthsOn(from, step * count, meant) <= past) {
      count++;
    }
    return monthsOn(from, step * count, meant);
  }
  const weekdays = repeat.days || bitOf(weekdayOf(from));
  let day = from;
  do {
    day = shiftIsoDay(day, repeat.unit === 'day' ? every : 1);
  } while (
    day <= past ||
    (repeat.unit === 'week' && !(fallsOn(weekdays, day) && weeksBetween(from, day) % every === 0))
  );
  return day;
};

/** The first day the task is really for: `day`, or for chosen weekdays the first of them from it on. */
export const firstRepeatDay = (repeat: TaskRepeat, day: IsoDay): IsoDay => {
  if (repeat.unit !== 'week' || !repeat.days) {
    return day;
  }
  let first = day;
  while (!fallsOn(repeat.days, first)) {
    first = shiftIsoDay(first, 1);
  }
  return first;
};
