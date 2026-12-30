import {titleKey} from './titleKey';
import {daySpan, mergeSpans, MINUTE_MS, overlapMs, spanOf, type Span, type TimeEntryData} from './time';
import type {ScreenDay} from './screenTime';
import {topOf, type TimeScale} from './dayLayout';

/** Which app was in front when, set beside the day: on the time line, and by what was timed meanwhile. */

/** One app within a stretch. */
interface AppShare {
  app: string;
  name: string;
  ms: number;
}

/** The phone in use, with pauses too short to matter left in. */
export interface AppSession extends Span {
  /** How long it was really in use. */
  ms: number;
  /** The longest first; none where only the lengths of the day are known. */
  apps: AppShare[];
}

/** A phone put down for less was not put away. */
const PAUSE_MS = 2 * MINUTE_MS;

const within = (spans: readonly Span[], window: Span): number =>
  spans.reduce((sum, span) => sum + overlapMs(span, window), 0);

const byLength = (a: AppShare, b: AppShare): number => b.ms - a.ms || (a.app < b.app ? -1 : 1);

/** The apps of a day inside one stretch of it. */
const appsWithin = (day: Pick<ScreenDay, 'apps'>, window: Span): AppShare[] =>
  day.apps
    .map(({app, name, spans = []}) => ({app, name, ms: within(spans, window)}))
    .filter(({ms}) => ms > 0)
    .sort(byLength);

/** The same app out of several stretches made one. */
const together = (lists: ReadonlyArray<readonly AppShare[]>): AppShare[] => {
  const totals = new Map<string, AppShare>();
  for (const {app, name, ms} of lists.flat()) {
    totals.set(app, {app, name, ms: (totals.get(app)?.ms ?? 0) + ms});
  }
  return [...totals.values()].sort(byLength);
};

/** The day as the times the phone was picked up and put down again. */
export const appSessions = (day: Pick<ScreenDay, 'spans' | 'apps'>): AppSession[] => {
  const held: Span[] = [];
  for (const span of day.spans) {
    const last = held[held.length - 1];
    if (last && span.start - last.end <= PAUSE_MS) {
      last.end = Math.max(last.end, span.end);
    } else {
      held.push({...span});
    }
  }
  return held.map(span => ({...span, ms: within(day.spans, span), apps: appsWithin(day, span)}));
};

/** Sessions close together under one label beside the time line. */
export interface AppMark extends AppSession {
  key: string;
  /** Where its first session begins. */
  top: number;
}

/** Shorter use is only drawn, not written beside the line. */
const LEAST_MARK_MS = MINUTE_MS;

/** One label for the sessions that begin within `apart` points of its top. */
export const foldApps = (sessions: readonly AppSession[], scale: TimeScale, apart: number): AppMark[] => {
  const marks: AppMark[] = [];
  for (const session of sessions) {
    const top = topOf(session.start, scale);
    const last = marks[marks.length - 1];
    if (last && top - last.top < apart) {
      last.end = Math.max(last.end, session.end);
      last.ms += session.ms;
      last.apps = together([last.apps, session.apps]);
    } else {
      marks.push({...session, key: String(session.start), top});
    }
  }
  return marks.filter(mark => mark.ms >= LEAST_MARK_MS);
};

/** What was timed, and the apps in front meanwhile. */
export interface AppsDuring {
  /** The name's key; null for the time nothing was timed. */
  key: string | null;
  title: string;
  categoryId: string | null;
  /** How long the phone was in use. */
  ms: number;
  /** How long the thing itself took, on the days the phone's use is known. */
  ofMs: number;
  apps: AppShare[];
}

/** Less of the phone than this says nothing. */
const LEAST_DURING_MS = 5 * MINUTE_MS;

/** What is left of `spans` outside `cuts`; both in order, and `cuts` never overlap. */
const outside = (spans: readonly Span[], cuts: readonly Span[]): Span[] =>
  spans.flatMap(span => {
    const left: Span[] = [];
    let from = span.start;
    for (const cut of cuts) {
      if (cut.end > from && cut.start < span.end) {
        if (cut.start > from) {
          left.push({start: from, end: cut.start});
        }
        from = Math.max(from, cut.end);
      }
    }
    return from < span.end ? [...left, {start: from, end: span.end}] : left;
  });

/**
 * Which apps were in front during what: everything timed that had the phone in use for a while, the most
 * of it first, and last the time nothing was timed.
 */
export const appsDuring = (
  days: readonly ScreenDay[],
  entries: readonly TimeEntryData[],
  now: number,
): AppsDuring[] => {
  const about = (timed: readonly Span[]) => ({
    ms: days.reduce((sum, day) => sum + timed.reduce((part, span) => part + within(day.spans, span), 0), 0),
    apps: together(days.flatMap(day => timed.map(span => appsWithin(day, span)))),
  });
  const known = days.map(({day}) => daySpan(day));
  const found = new Map<string, {last: TimeEntryData; spans: Span[]}>();
  for (const entry of entries) {
    const key = titleKey(entry.title);
    const one = found.get(key) ?? {last: entry, spans: []};
    found.set(key, {
      last: entry.startAt >= one.last.startAt ? entry : one.last,
      spans: [...one.spans, spanOf(entry, now)],
    });
  }
  const during = [...found].map(([key, {last, spans}]): AppsDuring => {
    const timed = mergeSpans(spans);
    return {
      key,
      title: last.title,
      categoryId: last.categoryId,
      ofMs: timed.reduce((sum, span) => sum + within(known, span), 0),
      ...about(timed),
    };
  });
  const free = outside(
    known.map(({start, end}) => ({start, end: Math.min(end, now)})).filter(({start, end}) => end > start),
    mergeSpans(entries.map(entry => spanOf(entry, now))),
  );
  const untimed = {
    key: null,
    title: '',
    categoryId: null,
    ofMs: free.reduce((sum, span) => sum + (span.end - span.start), 0),
    ...about(free),
  };
  return [...during.sort((a, b) => b.ms - a.ms), untimed].filter(({ms}) => ms >= LEAST_DURING_MS);
};
