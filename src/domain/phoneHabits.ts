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

/** The same three for each day by itself. Put down after midnight, `put` is past 24 hours. */
export const phoneDays = (days: readonly ScreenDay[], today: IsoDay): Array<PhoneHabits & {day: IsoDay}> => {
  const byDay = new Map(days.map(day => [day.day, day]));
  return days.map(({day, spans}) => {
    const next = byDay.get(shiftIsoDay(day, 1));
    const from = daySpan(day).start + DAWN_MS;
    const until = daySpan(day).end + DAWN_MS;
    const own: Span[] = [...spans, ...(next?.spans ?? [])].filter(({start}) => start >= from && start < until);
    const start = daySpan(day).start;
    const minutes = (moment: number): number => Math.round((moment - start) / MINUTE_MS);
    const [first] = own;
    const last = own[own.length - 1];
    return {
      day,
      picked: first ? minutes(first.start) % DAY_MINUTES : null,
      // Today is not over, and without the next day's row nobody knows how late it got.
      put: day < today && next !== undefined && last ? minutes(last.end) : null,
      away: own.reduce<number | null>((longest, span, index) => {
        const before = own[index - 1];
        return before && span.start - before.end > (longest ?? 0) ? span.start - before.end : longest;
      }, null),
    };
  });
};

const known = (values: ReadonlyArray<number | null>): number[] => values.filter(value => value !== null);

export const phoneHabits = (days: readonly ScreenDay[], today: IsoDay): PhoneHabits => {
  const lived = phoneDays(days, today);
  const put = middle(known(lived.map(day => day.put)));
  const away = known(lived.map(day => day.away));
  return {
    picked: middle(known(lived.map(day => day.picked))),
    put: put === null ? null : put % DAY_MINUTES,
    away: away.length === 0 ? null : Math.max(...away),
  };
};
