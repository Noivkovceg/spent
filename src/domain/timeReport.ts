import {shiftIsoDay} from './dates';
import {dayNumberIn, daysOf, daysSoFarIn, periodFor, periodKeyOf, shiftPeriodKey, type Period} from './period';
import {netSpent} from './periodMath';
import {
  coveredMs,
  coveredPerDay,
  coveredPerHour,
  daySpan,
  overlapMs,
  spanOf,
  totalsBy,
  type Span,
  type TimeEntryData,
  type TimeTotal,
} from './time';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';

/** What a time report covers: a week or a month. */
export type ReportLength = 'week' | 'month';

export interface ReportPeriod {
  period: Period;
  window: Span;
  /**
   * What it is compared with: the period before. A period still going on is compared with as many
   * days of the one before, or a Monday would always read as a bad week.
   */
  before: Span;
}

/** The week `day` is in; `weekOffset` is its first weekday, 0 for Sunday. */
export const weekOf = (day: IsoDay, weekOffset: number): Period => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  const into = (new Date(year, month - 1, date).getDay() - weekOffset + 7) % 7;
  const start = shiftIsoDay(day, -into);
  return {start, next: shiftIsoDay(start, 7)};
};

/** How many weeks before the one `today` is in the week of `day` is; 0 for this one and any later. */
export const weeksBack = (day: IsoDay, today: IsoDay, weekOffset: number): number =>
  Math.max(0, (dayNumberIn(weekOf(day, weekOffset), weekOf(today, weekOffset).start) - 1) / 7);

/** The week or month `back` periods before the one `today` is in. */
export const reportPeriod = (
  length: ReportLength,
  back: number,
  today: IsoDay,
  {weekOffset, monthStartDay}: {weekOffset: number; monthStartDay: number},
): ReportPeriod => {
  const monthKey = shiftPeriodKey(periodKeyOf(today, monthStartDay), -back);
  const period =
    length === 'week' ? weekOf(shiftIsoDay(today, -7 * back), weekOffset) : periodFor(monthKey, monthStartDay);
  const previous =
    length === 'week'
      ? weekOf(shiftIsoDay(period.start, -1), weekOffset)
      : periodFor(shiftPeriodKey(monthKey, -1), monthStartDay);
  const sameDays = shiftIsoDay(previous.start, daysSoFarIn(period, today));
  const previousEnd = back === 0 && sameDays < previous.next ? sameDays : previous.next;
  return {
    period,
    window: {start: daySpan(period.start).start, end: daySpan(period.next).start},
    before: {start: daySpan(previous.start).start, end: daySpan(previousEnd).start},
  };
};

/** One activity, by its name: how long, how often, and what was spent meanwhile. */
interface ActivityTotal extends TimeTotal {
  title: string;
  categoryId: string | null;
  spent: number;
}

/** One category: its time, the time it had in the stretch before, and its share of the longest. */
interface CategoryTotal extends TimeTotal {
  beforeMs: number;
  spent: number;
}

export interface TimeReport {
  totalMs: number;
  /** How much more the things add up to than the clock says: the minutes two of them ran at once. */
  doubledMs: number;
  /** The total less the one before; null when nothing was recorded before. */
  changeMs: number | null;
  perDayMs: number;
  /** Each day, and what it was made of by category, in the categories' own order. */
  days: Array<{day: IsoDay; ms: number; parts: Array<{key: string; ms: number}>}>;
  /** By category id; '' for none. The longest first. */
  categories: CategoryTotal[];
  activities: ActivityTotal[];
  hours: number[];
  /** The same by weekday, Sunday first. */
  weekHours: number[][];
  /** How many times something was begun or went on in the period. */
  count: number;
  /** The longest one thing went on without a stop, within the period; 0 with nothing. */
  longestMs: number;
  /** What was paid during the period's entries. */
  spent: number;
}

/** Works a report out from its rows. */
export const timeReport = (
  {entries, paid}: {entries: readonly TimeEntryData[]; paid: ReadonlyArray<{entryId: string; amount: number}>},
  {period, window, before}: ReportPeriod,
  today: IsoDay,
  now: number,
): TimeReport => {
  const covered = (span: Span): number =>
    coveredMs(
      entries
        .map(entry => spanOf(entry, now))
        .filter(own => overlapMs(own, span) > 0)
        .map(own => ({start: Math.max(own.start, span.start), end: Math.min(own.end, span.end)})),
    );
  const totalMs = covered(window);
  const beforeMs = covered(before);
  const inside = entries.filter(entry => overlapMs(spanOf(entry, now), window) > 0);
  const byId = new Map(inside.map(entry => [entry.id, entry]));
  const spentBy = (keyOf: (entry: TimeEntryData) => string): Map<string, number> => {
    const amounts = new Map<string, Array<{amount: number}>>();
    for (const payment of paid) {
      const entry = byId.get(payment.entryId);
      if (entry) {
        const key = keyOf(entry);
        amounts.set(key, [...(amounts.get(key) ?? []), payment]);
      }
    }
    return new Map([...amounts].map(([key, rows]) => [key, netSpent(rows, [])]));
  };

  const categoryKey = (entry: TimeEntryData): string => entry.categoryId ?? '';
  const activityKey = (entry: TimeEntryData): string => titleKey(entry.title);
  const categorySpent = spentBy(categoryKey);
  const activitySpent = spentBy(activityKey);
  const categoryBefore = new Map(totalsBy(entries, categoryKey, before, now).map(total => [total.key, total.ms]));
  // An activity is shown under the words and category it was last given.
  const newest = new Map<string, TimeEntryData>();
  for (const entry of inside) {
    const key = activityKey(entry);
    if ((newest.get(key)?.startAt ?? -Infinity) <= entry.startAt) {
      newest.set(key, entry);
    }
  }
  const days = daysOf(period);
  const perDay = coveredPerDay(entries, days, now);
  const categories = totalsBy(entries, categoryKey, window, now);
  const perDayOf = new Map(
    categories.map(({key}) => [
      key,
      coveredPerDay(
        inside.filter(entry => categoryKey(entry) === key),
        days,
        now,
      ),
    ]),
  );
  const weekHours = Array.from({length: 7}, () => Array.from({length: 24}, () => 0));
  for (const day of days) {
    const own = daySpan(day);
    const row = weekHours[new Date(own.start).getDay()] ?? [];
    coveredPerHour(inside, own, now).forEach((ms, hour) => {
      row[hour] = (row[hour] ?? 0) + ms;
    });
  }
  const summedMs = inside.reduce((sum, entry) => sum + overlapMs(spanOf(entry, now), window), 0);

  return {
    totalMs,
    doubledMs: Math.max(0, summedMs - totalMs),
    changeMs: beforeMs > 0 ? totalMs - beforeMs : null,
    perDayMs: totalMs / Math.max(1, daysSoFarIn(period, today)),
    days: days.map((day, index) => ({
      day,
      ms: perDay[index] ?? 0,
      parts: categories.flatMap(({key}) => {
        const ms = perDayOf.get(key)?.[index] ?? 0;
        return ms > 0 ? [{key, ms}] : [];
      }),
    })),
    categories: categories.map(total => ({
      ...total,
      beforeMs: categoryBefore.get(total.key) ?? 0,
      spent: categorySpent.get(total.key) ?? 0,
    })),
    activities: totalsBy(entries, activityKey, window, now).map(total => ({
      ...total,
      title: newest.get(total.key)?.title ?? '',
      categoryId: newest.get(total.key)?.categoryId ?? null,
      spent: activitySpent.get(total.key) ?? 0,
    })),
    hours: coveredPerHour(entries, window, now),
    weekHours,
    count: inside.length,
    longestMs: Math.max(0, ...inside.map(entry => overlapMs(spanOf(entry, now), window))),
    spent: netSpent(
      paid.filter(payment => byId.has(payment.entryId)),
      [],
    ),
  };
};

/** Hours of the day in a row: from the start of `from` to the end of `last`. */
export interface HourSpan {
  from: number;
  last: number;
}

/**
 * The three hours in a row with the most time in them, less those at either end with nothing in them:
 * an hour's work at five is "5 to 6", not "4 to 7". Null with no time.
 */
export const busiestHours = (hours: readonly number[]): HourSpan | null => {
  let best: HourSpan | null = null;
  let most = 0;
  for (let start = 0; start + 3 <= hours.length; start++) {
    const held = [start, start + 1, start + 2].filter(hour => (hours[hour] ?? 0) > 0);
    const [from] = held;
    const last = held[held.length - 1];
    const sum = held.reduce((total, hour) => total + (hours[hour] ?? 0), 0);
    if (sum > most && from !== undefined && last !== undefined) {
      best = {from, last};
      most = sum;
    }
  }
  return best;
};
