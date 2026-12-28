import {shiftIsoDay} from './dates';
import {dayNumberOf, dayOfNumber} from './dayNumber';
import type {HabitDays} from './habitDays';
import {daysIn, daysSoFarIn, periodFor, periodKeyOf, shiftPeriodKey, type Period} from './period';
import type {IsoDay} from './types';
import {weekdayOf, type Weekday} from './weekdays';

/** What a habit's page draws: how much was done per week, month, quarter or year, and on which weekdays. */

export const HISTORY_UNITS = ['week', 'month', 'quarter', 'year'] as const;
export type HistoryUnit = (typeof HISTORY_UNITS)[number];

/** How many of each the chart holds, the current one last. */
const SHOWN: Readonly<Record<HistoryUnit, number>> = {week: 8, month: 12, quarter: 8, year: 5};
/** A young habit still gets a chart's worth of room. */
const LEAST_SHOWN = 4;
const MONTHS: Readonly<Record<Exclude<HistoryUnit, 'week'>, number>> = {month: 1, quarter: 3, year: 12};

/** When the user's weeks and months start: `weekOffset` 0 is Sunday. */
interface CalendarStarts {
  weekOffset: number;
  monthStartDay: number;
}

/** The week, month, quarter or year `back` ones before the one `today` is in. */
const stretch = (
  unit: HistoryUnit,
  back: number,
  today: IsoDay,
  {weekOffset, monthStartDay}: CalendarStarts,
): Period => {
  if (unit === 'week') {
    const start = shiftIsoDay(today, -((weekdayOf(today) - weekOffset + 7) % 7) - 7 * back);
    return {start, next: shiftIsoDay(start, 7)};
  }
  const months = MONTHS[unit];
  const key = periodKeyOf(today, monthStartDay);
  const firstKey = shiftPeriodKey(key, -((Number(key.slice(5)) - 1) % months) - months * back);
  return {
    start: periodFor(firstKey, monthStartDay).start,
    next: periodFor(shiftPeriodKey(firstKey, months), monthStartDay).start,
  };
};

/** What was done from `period.start` over `length` days: how many times, or how much of a number. */
const sumOver = ({first, marks, amounts}: HabitDays, start: IsoDay, length: number, times: boolean): number => {
  const from = dayNumberOf(start) - first;
  const range = [Math.max(0, from), Math.max(0, from + length)] as const;
  return times
    ? marks.slice(...range).filter(mark => mark === 'done').length
    : amounts.slice(...range).reduce((sum, amount) => sum + amount, 0);
};

export interface HistoryBar {
  period: Period;
  /** How many times it was done, or how much of a number there was. */
  figure: number;
  /** The one before, over as many days as this one has had; null when the habit had not begun by then. */
  before: number | null;
}

/** The bars of a habit's history, oldest first; those before it began are left out, down to LEAST_SHOWN. */
export const habitHistory = (
  days: HabitDays,
  isNumber: boolean,
  unit: HistoryUnit,
  today: IsoDay,
  starts: CalendarStarts,
): HistoryBar[] => {
  const began = dayOfNumber(days.first);
  return Array.from({length: SHOWN[unit]}, (_, i) => SHOWN[unit] - 1 - i)
    .map((back): HistoryBar => {
      const period = stretch(unit, back, today, starts);
      const previous = stretch(unit, back + 1, today, starts);
      const comparable = Math.min(daysSoFarIn(period, today), daysIn(previous));
      return {
        period,
        figure: sumOver(days, period.start, daysIn(period), !isNumber),
        before:
          previous.next <= began
            ? null
            : sumOver(days, previous.start, back === 0 ? comparable : daysIn(previous), !isNumber),
      };
    })
    .filter(({period}, i, all) => period.next > began || i >= all.length - LEAST_SHOWN);
};

/** One weekday's part: on how many of them it was done, or how much of a number an average one had. */
export interface WeekdayShare {
  weekday: Weekday;
  /** Those that counted: every one since the habit began, less the skipped ones. */
  counted: number;
  done: number;
  /** For a yes or no the share done, 0 to 1; for a number the average amount. */
  figure: number;
}

/** How each weekday went, Sunday first. */
export const habitWeekdays = ({first, marks, amounts}: HabitDays, isNumber: boolean): WeekdayShare[] => {
  const begins = weekdayOf(dayOfNumber(first));
  return ([0, 1, 2, 3, 4, 5, 6] as const).map(weekday => {
    let counted = 0;
    let done = 0;
    let amount = 0;
    for (let at = (weekday - begins + 7) % 7; at < marks.length; at += 7) {
      if (marks[at] !== 'skipped') {
        counted++;
        done += marks[at] === 'done' ? 1 : 0;
        amount += amounts[at] ?? 0;
      }
    }
    return {weekday, counted, done, figure: counted === 0 ? 0 : (isNumber ? amount : done) / counted};
  });
};

/** One point of the strength line. */
export interface StrengthPoint {
  day: IsoDay;
  score: number;
}

/**
 * The strength over the last `length` days as at most `count` points, the last one `today`'s; null for
 * all of it. Days before the habit began are 0.
 */
export const strengthLine = (
  {first}: HabitDays,
  scores: readonly number[],
  length: number | null,
  count: number,
): StrengthPoint[] => {
  const end = first + scores.length - 1;
  const span = Math.max(1, (length ?? Math.max(scores.length, 7)) - 1);
  const steps = Math.min(count - 1, span);
  return Array.from({length: steps + 1}, (_, i) => {
    const dayNumber = Math.round(end - span + (span * i) / steps);
    return {day: dayOfNumber(dayNumber), score: scores[dayNumber - first] ?? 0};
  });
};
