import type {Period} from './period';
import {screenPerDay, type ScreenDay} from './screenTime';
import {
  coveredMs,
  coveredPerHour,
  daySpan,
  mergeSpans,
  MINUTE_MS,
  overlapMs,
  spanOf,
  type Span,
  type TimeEntryData,
} from './time';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';

/** One app over a week or a month: how long, on which days, when, and during what. Pure. */

/** What was timed while the app was open. */
interface AppBeside {
  /** The title's key; null for the time nothing was timed. */
  key: string | null;
  title: string;
  categoryId: string | null;
  ms: number;
}

export interface AppDetail {
  ms: number;
  /** The average day, and that of the stretch before; null where no day is known. */
  perDayMs: number | null;
  beforePerDayMs: number | null;
  opens: number;
  days: Array<{day: IsoDay; ms: number}>;
  /** By hour of the day; null when it was not kept when the app was open. */
  hours: number[] | null;
  beside: AppBeside[];
}

/** Less than this beside something says nothing. */
const LEAST_BESIDE_MS = MINUTE_MS;

const besideOf = (spans: readonly Span[], entries: readonly TimeEntryData[], now: number): AppBeside[] => {
  const within = (timed: readonly Span[]): Span[] =>
    timed.flatMap(one =>
      spans
        .filter(span => overlapMs(span, one) > 0)
        .map(span => ({start: Math.max(span.start, one.start), end: Math.min(span.end, one.end)})),
    );
  const found = new Map<string, {last: TimeEntryData; spans: Span[]}>();
  for (const entry of entries) {
    const key = titleKey(entry.title);
    const known = found.get(key) ?? {last: entry, spans: []};
    found.set(key, {
      last: entry.startAt >= known.last.startAt ? entry : known.last,
      spans: [...known.spans, spanOf(entry, now)],
    });
  }
  const timed = [...found].map(([key, {last, spans: own}]): AppBeside => ({
    key,
    title: last.title,
    categoryId: last.categoryId,
    ms: coveredMs(within(mergeSpans(own))),
  }));
  const free = coveredMs([...spans]) - coveredMs(within(mergeSpans(entries.map(entry => spanOf(entry, now)))));
  return [...timed.sort((a, b) => b.ms - a.ms), {key: null, title: '', categoryId: null, ms: free}].filter(
    ({ms}) => ms >= LEAST_BESIDE_MS,
  );
};

/** Everything about `app` in `period`. `days` and `before` are the days known in it and in the stretch before. */
export const appDetail = (
  {app, name}: {app: string; name: string},
  {
    days,
    before,
    entries,
  }: {days: readonly ScreenDay[]; before: readonly ScreenDay[]; entries: readonly TimeEntryData[]},
  {start, next}: Period,
  all: readonly IsoDay[],
  today: IsoDay,
  now: number,
): AppDetail => {
  const own = days.flatMap(day => day.apps.filter(one => one.app === app).map(use => ({day: day.day, use})));
  const msOf = new Map(own.map(({day, use}) => [day, use.ms]));
  const spans = own.flatMap(({use}) => use.spans ?? []);
  // Days kept without the times would make the hours look emptier than they were.
  const whenKnown = own.length > 0 && own.every(({use}) => use.spans !== undefined);
  return {
    ms: own.reduce((sum, {use}) => sum + use.ms, 0),
    perDayMs: screenPerDay(days, name, today),
    beforePerDayMs: screenPerDay(before, name, today),
    opens: own.reduce((sum, {use}) => sum + use.opens, 0),
    days: all.map(day => ({day, ms: msOf.get(day) ?? 0})),
    hours: whenKnown
      ? coveredPerHour(
          spans.map(span => ({startAt: span.start, endAt: span.end})),
          {start: daySpan(start).start, end: daySpan(next).start},
          now,
        )
      : null,
    beside: whenKnown ? besideOf(spans, entries, now) : [],
  };
};
