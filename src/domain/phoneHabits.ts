import {shiftIsoDay} from './dates';
import type {ScreenDay} from './screenTime';
import {daySpan, HOUR_MS, MINUTE_MS, type Span} from './time';
import type {IsoDay} from './types';

/** When a day with the phone usually begins and ends, and the longest it was left alone. Pure. */

export interface PhoneHabits {
  /** Minutes after midnight, the middle one of the days known; null with none. */
  picked: number | null;
  /** The same for the last use before sleep, which may be past midnight. */
  put: number | null;
  /** The longest time without it between the two. */
  away: number | null;
}

/** Use before this hour belongs to the evening before. */
const DAWN_MS = 4 * HOUR_MS;
const DAY_MINUTES = 24 * 60;

const middle = (values: readonly number[]): number | null => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)] ?? null;
};

export const phoneHabits = (days: readonly ScreenDay[], today: IsoDay): PhoneHabits => {
  const known = new Map(days.map(day => [day.day, day]));
  const lived = days.map(({day, spans}) => {
    const next = known.get(shiftIsoDay(day, 1));
    const from = daySpan(day).start + DAWN_MS;
    const until = daySpan(day).end + DAWN_MS;
    const own: Span[] = [...spans, ...(next?.spans ?? [])].filter(({start}) => start >= from && start < until);
    // Today is not over, and without the next day's row nobody knows how late it got.
    return {start: daySpan(day).start, spans: own, over: day < today && next !== undefined};
  });
  const minutes = (moment: number, start: number): number => Math.round((moment - start) / MINUTE_MS) % DAY_MINUTES;
  const ends = lived.flatMap(({start, spans, over}) => {
    const last = spans[spans.length - 1];
    return over && last ? [Math.round((last.end - start) / MINUTE_MS)] : [];
  });
  const put = middle(ends);
  return {
    picked: middle(lived.flatMap(({start, spans}) => (spans[0] ? [minutes(spans[0].start, start)] : []))),
    put: put === null ? null : put % DAY_MINUTES,
    away: lived.reduce<number | null>(
      (most, {spans}) =>
        spans.reduce<number | null>((longest, {start}, index) => {
          const before = spans[index - 1];
          return before && start - before.end > (longest ?? 0) ? start - before.end : longest;
        }, most),
      null,
    ),
  };
};
