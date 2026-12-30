import {daysOf, type Period} from './period';
import {netSpent} from './periodMath';
import {coveredMs, coveredPerDay, coveredPerHour, overlapMs, spanOf, totalsBy, type TimeEntryData} from './time';
import {reportPeriod, type ReportLength, type ReportPeriod} from './timeReport';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';
import {entriesWithin, type When} from './when';

/** What a detail page is about: everything, one activity, by its title's key, or one category, by its id ('' for none). */
export interface DetailSubject {
  of: 'all' | 'activity' | 'category';
  key: string;
}

/** How many weeks or months stand side by side. */
const DETAIL_PERIODS = {week: 8, month: 6} as const satisfies Record<ReportLength, number>;

/** The periods a detail page compares, oldest first, the last being `back` periods before the current one. */
export const detailPeriods = (
  length: ReportLength,
  back: number,
  today: IsoDay,
  options: {weekOffset: number; monthStartDay: number},
): ReportPeriod[] =>
  Array.from({length: DETAIL_PERIODS[length]}, (_, index) =>
    reportPeriod(length, back + DETAIL_PERIODS[length] - 1 - index, today, options),
  );

/** The entries a page is about, cut down to a part of the week where it is about one. */
export const entriesOfSubject = (
  entries: readonly TimeEntryData[],
  {of, key}: DetailSubject,
  when: When | null = null,
  now = 0,
): TimeEntryData[] => {
  const own = entries.filter(
    entry => of === 'all' || (of === 'category' ? (entry.categoryId ?? '') : titleKey(entry.title)) === key,
  );
  return when ? entriesWithin(own, when, now) : own;
};

export interface TimeDetail {
  ms: number;
  /** The same stretch of the period before. */
  beforeMs: number;
  count: number;
  /** By weekday, Sunday first. */
  weekdays: number[];
  hours: number[];
  spent: number;
  /** Newest first. */
  sessions: TimeEntryData[];
}

/** `once`: two things at once are one stretch of time, as in the report's total. */
const msIn = (
  entries: readonly TimeEntryData[],
  window: {start: number; end: number},
  now: number,
  once: boolean,
): number => {
  const own = entries.map(entry => spanOf(entry, now)).filter(span => overlapMs(span, window) > 0);
  return once
    ? coveredMs(own.map(({start, end}) => ({start: Math.max(start, window.start), end: Math.min(end, window.end)})))
    : own.reduce((sum, span) => sum + overlapMs(span, window), 0);
};

/** The subject's time in each period, for the bars. */
export const perPeriod = (
  entries: readonly TimeEntryData[],
  periods: readonly ReportPeriod[],
  now: number,
  once = false,
): Array<{period: Period; ms: number}> =>
  periods.map(({period, window}) => ({period, ms: msIn(entries, window, now, once)}));

/** Everything about the subject in one of the periods; `entries` are already its own. */
export const timeDetail = (
  {entries, paid}: {entries: readonly TimeEntryData[]; paid: ReadonlyArray<{entryId: string; amount: number}>},
  {period, window, before}: ReportPeriod,
  now: number,
  once = false,
): TimeDetail => {
  const sessions = entries.filter(entry => overlapMs(spanOf(entry, now), window) > 0);
  const own = new Set(sessions.map(entry => entry.id));
  const days = daysOf(period);
  const weekdays = Array.from({length: 7}, () => 0);
  coveredPerDay(sessions, days, now).forEach((ms, index) => {
    const [year = 0, month = 1, date = 1] = (days[index] ?? '').split('-').map(Number);
    const weekday = new Date(year, month - 1, date).getDay();
    weekdays[weekday] = (weekdays[weekday] ?? 0) + ms;
  });
  return {
    ms: msIn(sessions, window, now, once),
    beforeMs: msIn(entries, before, now, once),
    count: own.size,
    weekdays,
    hours: coveredPerHour(sessions, window, now),
    spent: netSpent(
      paid.filter(payment => own.has(payment.entryId)),
      [],
    ),
    sessions: [...sessions].sort((a, b) => b.startAt - a.startAt),
  };
};

/** What a category's time was made of: its activities, the longest first, under the words last given. */
export const activitiesOf = (
  sessions: readonly TimeEntryData[],
  window: {start: number; end: number},
  now: number,
): Array<{key: string; title: string; ms: number; count: number}> => {
  // Newest first, so the first of each is the last one given.
  const titles = new Map<string, string>();
  for (const entry of sessions) {
    const key = titleKey(entry.title);
    if (!titles.has(key)) {
      titles.set(key, entry.title);
    }
  }
  return totalsBy(sessions, entry => titleKey(entry.title), window, now).map(total => ({
    ...total,
    title: titles.get(total.key) ?? '',
  }));
};
