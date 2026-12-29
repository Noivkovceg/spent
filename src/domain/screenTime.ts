import {shiftIsoDay} from './dates';
import {coveredPerHour, daySpan, mergeSpans, MINUTE_MS, overlapMs, spanOf, type Span, type TimeEntryData} from './time';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';

/**
 * Screen time (schema v10): how long the phone was in use, in which apps, and when. Android keeps its log
 * for about a week, so Spent keeps a line for each day of its own. Pure; data/screenTime reads the phone.
 */

/** One app in front of the user, without a break. */
interface AppStretch extends Span {
  app: string;
  name: string;
}

/** The phone's log as it was read. */
export interface PhoneUse {
  /** The oldest thing the log still knows; 0 when it knows nothing. */
  first: number;
  /** In order, no two at once. */
  stretches: readonly AppStretch[];
  unlocks: readonly number[];
}

/** One app on one day, or over a stretch of days. */
export interface AppUse {
  /** Android's own name for it, 'org.telegram.messenger': two apps may be called the same. */
  app: string;
  name: string;
  ms: number;
  /** How many times it was turned to. */
  opens: number;
}

export interface ScreenDay {
  day: IsoDay;
  ms: number;
  unlocks: number;
  /** When the phone was in use, in order. */
  spans: Span[];
  /** The longest first. */
  apps: AppUse[];
}

/** Back in the same app within this long, it was never left: a look at the share sheet is no new visit. */
const SAME_VISIT_MS = MINUTE_MS;
/** An app glanced at for less is in the day's total, not in its list. */
const LEAST_APP_MS = 10_000;
/** Pauses this short between two apps are not kept: they are the phone changing over. */
const CHANGEOVER_MS = 5_000;

const dayOf = (day: IsoDay, use: PhoneUse): ScreenDay => {
  const window = daySpan(day);
  const apps = new Map<string, AppUse>();
  const spans: Span[] = [];
  let ms = 0;
  let previous: AppStretch | null = null;
  for (const stretch of use.stretches) {
    const length = overlapMs(stretch, window);
    if (length > 0) {
      const known = apps.get(stretch.app) ?? {app: stretch.app, name: stretch.name, ms: 0, opens: 0};
      const isNewVisit = previous?.app !== stretch.app || stretch.start - previous.end > SAME_VISIT_MS;
      apps.set(stretch.app, {
        ...known,
        ms: known.ms + length,
        // Open over midnight, it was turned to the day before.
        opens: known.opens + (isNewVisit && stretch.start >= window.start ? 1 : 0),
      });
      ms += length;
      const span = {start: Math.max(stretch.start, window.start), end: Math.min(stretch.end, window.end)};
      const last = spans[spans.length - 1];
      if (last && span.start - last.end <= CHANGEOVER_MS) {
        last.end = span.end;
      } else {
        spans.push(span);
      }
    }
    previous = stretch;
  }
  return {
    day,
    ms,
    unlocks: use.unlocks.filter(at => at >= window.start && at < window.end).length,
    spans,
    apps: [...apps.values()].filter(app => app.ms >= LEAST_APP_MS).sort((a, b) => b.ms - a.ms),
  };
};

/**
 * The days from `from` to `today` the log can tell. A day it had begun to forget is left out: half a day
 * would read as a good one. Today is always half a day.
 */
export const screenDays = (use: PhoneUse, from: IsoDay, today: IsoDay): ScreenDay[] => {
  const days: ScreenDay[] = [];
  for (let day = from; use.first > 0 && day <= today; day = shiftIsoDay(day, 1)) {
    if (day === today || use.first <= daySpan(day).start) {
      days.push(dayOf(day, use));
    }
  }
  return days;
};

/** When the phone was in use, as a day's row keeps it: "27120-28230,…", in seconds from the day's start. */
export const packSpans = (day: IsoDay, spans: readonly Span[]): string => {
  const {start} = daySpan(day);
  const second = (at: number): number => Math.round((at - start) / 1000);
  return spans.map(span => `${second(span.start)}-${second(span.end)}`).join(',');
};

/** Reads packSpans' words back; a part that is no span is passed over. */
export const unpackSpans = (day: IsoDay, packed: string): Span[] => {
  const {start} = daySpan(day);
  return packed
    .split(',')
    .map(part => part.split('-').map(Number))
    .flatMap(([from = Number.NaN, to = Number.NaN]) =>
      to > from ? [{start: start + from * 1000, end: start + to * 1000}] : [],
    );
};

/** The day's apps, as its row keeps them. */
export const packApps = (apps: readonly AppUse[]): string =>
  JSON.stringify(apps.map(({app, name, ms, opens}) => [app, name, ms, opens]));

const isPackedApp = (row: unknown): row is [string, string, number, number] =>
  Array.isArray(row) &&
  typeof row[0] === 'string' &&
  typeof row[1] === 'string' &&
  typeof row[2] === 'number' &&
  typeof row[3] === 'number';

/** Reads packApps' words back; anything else is no app. */
export const unpackApps = (packed: string): AppUse[] => {
  try {
    const rows: unknown = JSON.parse(packed);
    return Array.isArray(rows)
      ? rows.filter(isPackedApp).map(([app, name, ms, opens]) => ({app, name, ms, opens}))
      : [];
  } catch {
    return [];
  }
};

/** The days an average is taken of: whole ones, or today while there is no other. */
const wholeDays = (days: readonly ScreenDay[], today: string): readonly ScreenDay[] => {
  const whole = days.filter(({day}) => day < today);
  return whole.length > 0 ? whole : days;
};

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

/** The average day: of the whole phone, or of one app by its name. Null when no day is known. */
export const screenPerDay = (days: readonly ScreenDay[], appName: string, today: string): number | null => {
  const counted = wholeDays(days, today);
  const key = titleKey(appName);
  return counted.length === 0
    ? null
    : sum(
        counted.map(day =>
          key === '' ? day.ms : sum(day.apps.filter(app => titleKey(app.name) === key).map(app => app.ms)),
        ),
      ) / counted.length;
};

/** Fewer days than this on either side, and a week is not set beside another. */
const LEAST_DAYS = 3;

/** Phone in hand while something was being timed. */
interface PhoneDuring {
  title: string;
  categoryId: string | null;
  ms: number;
  /** How long the thing itself took on the days the phone's use is known. */
  ofMs: number;
}

export interface ScreenReport {
  /** The average day, and that of the stretch before; null when too few of its days are known. */
  perDayMs: number;
  beforePerDayMs: number | null;
  totalMs: number;
  unlocksPerDay: number;
  days: Array<{day: IsoDay; ms: number}>;
  /** Over the whole stretch, the longest first. */
  apps: AppUse[];
  hours: number[];
  during: PhoneDuring[];
}

/** One app over several days, under the name it had last. */
export const appTotals = (days: readonly ScreenDay[]): AppUse[] => {
  const totals = new Map<string, AppUse>();
  for (const {apps} of days) {
    for (const {app, name, ms, opens} of apps) {
      const known = totals.get(app);
      totals.set(app, {app, name, ms: (known?.ms ?? 0) + ms, opens: (known?.opens ?? 0) + opens});
    }
  }
  return [...totals.values()].sort((a, b) => b.ms - a.ms || (a.app < b.app ? -1 : 1));
};

/** Less of the phone than this while something was timed says nothing. */
const LEAST_DURING_MS = 5 * MINUTE_MS;

const phoneDuring = (days: readonly ScreenDay[], entries: readonly TimeEntryData[], now: number): PhoneDuring[] => {
  const known = days.map(({day, spans}) => ({window: daySpan(day), spans}));
  const found = new Map<string, {last: TimeEntryData; spans: Span[]}>();
  for (const entry of entries) {
    const key = titleKey(entry.title);
    const about = found.get(key) ?? {last: entry, spans: []};
    found.set(key, {
      last: entry.startAt >= about.last.startAt ? entry : about.last,
      spans: [...about.spans, spanOf(entry, now)],
    });
  }
  return [...found]
    .filter(([key]) => key !== '')
    .map(([, {last, spans}]) => {
      const timed = mergeSpans(spans);
      const within = (of: readonly Span[]) => sum(timed.flatMap(span => of.map(other => overlapMs(span, other))));
      return {
        title: last.title,
        categoryId: last.categoryId,
        ms: sum(known.map(day => within(day.spans))),
        ofMs: within(known.map(day => day.window)),
      };
    })
    .filter(({ms}) => ms >= LEAST_DURING_MS)
    .sort((a, b) => b.ms - a.ms);
};

/** A week's or a month's screen time. `days` and `before` are the days known in each; `all` names every day to draw. */
export const screenReport = (
  {
    days,
    before,
    entries,
  }: {
    days: readonly ScreenDay[];
    before: readonly ScreenDay[];
    entries: readonly TimeEntryData[];
  },
  all: readonly IsoDay[],
  today: IsoDay,
  now: number,
): ScreenReport => {
  const counted = wholeDays(days, today);
  const comparable = before.length >= LEAST_DAYS && counted.filter(({day}) => day < today).length >= LEAST_DAYS;
  const msOf = new Map(days.map(({day, ms}) => [day, ms]));
  return {
    perDayMs: screenPerDay(days, '', today) ?? 0,
    beforePerDayMs: comparable ? screenPerDay(before, '', today) : null,
    totalMs: sum(days.map(day => day.ms)),
    unlocksPerDay: counted.length === 0 ? 0 : Math.round(sum(counted.map(day => day.unlocks)) / counted.length),
    days: all.map(day => ({day, ms: msOf.get(day) ?? 0})),
    apps: appTotals(days),
    hours: hoursOf(days),
    during: phoneDuring(days, entries, now),
  };
};

/** How long the phone was in use in each hour of the day, all days together. */
const hoursOf = (days: readonly ScreenDay[]): number[] => {
  const [first] = days;
  const last = days[days.length - 1];
  return first && last
    ? coveredPerHour(
        days.flatMap(day => day.spans.map(span => ({startAt: span.start, endAt: span.end}))),
        {start: daySpan(first.day).start, end: daySpan(last.day).end},
        0,
      )
    : Array.from({length: 24}, () => 0);
};
