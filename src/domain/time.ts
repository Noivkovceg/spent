import {shiftIsoDay} from './dates';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';

/** What a repeating task repeats by. */
export const REPEAT_UNITS = ['day', 'week', 'month', 'year'] as const;
export type RepeatUnit = (typeof REPEAT_UNITS)[number];

/** Something to do, as the screens see it. */
export interface TaskData {
  id: string;
  userId: string;
  title: string;
  note: string;
  categoryId: string | null;
  /** The day it is planned for, or null for any day. */
  plannedDay: IsoDay | null;
  /** When it was ticked off (epoch ms), or null while it is open. */
  doneAt: number | null;
  sortOrder: number;
  /** v8. When in its day, in minutes after midnight, and how long it should take; null when not said. */
  startMinute: number | null;
  minutes: number | null;
  /** Every so many `repeatUnit`s; null for once. `repeatDays` as domain/taskRepeat. */
  repeatEvery: number | null;
  repeatUnit: RepeatUnit | null;
  repeatDays: number | null;
  /** The task it is a step of. */
  parentId: string | null;
  /** Minutes before it starts (or, with no time, before 9:00 of its day); null for no reminder. */
  remindMinutes: number | null;
  starred: boolean;
}

/** What a task has when nothing was said about its time, repeats or steps. */
export const PLAIN_TASK_PLAN = {
  startMinute: null,
  minutes: null,
  repeatEvery: null,
  repeatUnit: null,
  repeatDays: null,
  parentId: null,
  remindMinutes: null,
  starred: false,
} as const;

/** One stretch of time, as the screens see it. */
export interface TimeEntryData {
  id: string;
  userId: string;
  taskId: string | null;
  /** '' while nobody has said what it was. */
  title: string;
  categoryId: string | null;
  /** Epoch milliseconds. */
  startAt: number;
  /** Null while the timer runs. */
  endAt: number | null;
}

/** A stretch of time between two moments, `end` not included. */
export interface Span {
  start: number;
  end: number;
}

export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

/** The longest one entry may be: a timer forgotten over a weekend can still be stopped and then corrected. */
export const MAX_ENTRY_MS = 7 * DAY_MS;

/** A stop taken back this soon was a slip: nothing is asked, the timer has simply gone on. */
export const SLIP_MS = 2 * MINUTE_MS;

/** For so long the last thing stopped is offered to go on with, in the first place one looks. */
const JUST_STOPPED_MS = 15 * MINUTE_MS;

/** Whether a finished entry can be gone on with: one of this day or the night before, not of last week. */
export const canGoOn = ({startAt, endAt}: Pick<TimeEntryData, 'startAt' | 'endAt'>, now: number): boolean =>
  endAt !== null && now - startAt < DAY_MS;

/** Whether two are about one thing: the same task, or the same words. Two with no name are two things. */
export const isSameThing = (
  a: Pick<TimeEntryData, 'taskId' | 'title'>,
  b: Pick<TimeEntryData, 'taskId' | 'title'>,
): boolean =>
  a.taskId && b.taskId ? a.taskId === b.taskId : a.title !== '' && titleKey(a.title) === titleKey(b.title);

/** The last thing stopped, while it is fresh and nothing like it runs: a stop by mistake is seen, and put right. */
export const justStopped = (entries: readonly TimeEntryData[], now: number): TimeEntryData | null => {
  let last: (TimeEntryData & {endAt: number}) | null = null;
  for (const entry of entries) {
    const {endAt} = entry;
    if (endAt !== null && canGoOn(entry, now) && now - endAt < JUST_STOPPED_MS && endAt > (last?.endAt ?? 0)) {
      last = {...entry, endAt};
    }
  }
  const stopped = last;
  return stopped && !entries.some(entry => entry.endAt === null && isSameThing(entry, stopped)) ? stopped : null;
};

/** Where a local day starts, and where the next one does. 23 or 25 hours apart when the clocks change. */
export const daySpan = (day: IsoDay): Span => ({start: localMidnight(day), end: localMidnight(shiftIsoDay(day, 1))});

const localMidnight = (day: IsoDay): number => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(year, month - 1, date).getTime();
};

/** An entry as a span: a running one reaches `now`. */
export const spanOf = (entry: Pick<TimeEntryData, 'startAt' | 'endAt'>, now: number): Span => ({
  start: entry.startAt,
  end: Math.max(entry.endAt ?? now, entry.startAt),
});

/** How long an entry has lasted so far. */
export const durationOf = (entry: Pick<TimeEntryData, 'startAt' | 'endAt'>, now: number): number => {
  const span = spanOf(entry, now);
  return span.end - span.start;
};

/** The part of `span` inside `window`, in ms: an entry over midnight gives each day its own share. */
export const overlapMs = (span: Span, window: Span): number =>
  Math.max(0, Math.min(span.end, window.end) - Math.max(span.start, window.start));

/** The spans with those that overlap or touch made one, in order: the same minute is never counted twice. */
export const mergeSpans = (spans: readonly Span[]): Span[] => {
  const merged: Span[] = [];
  for (const span of [...spans].sort((a, b) => a.start - b.start)) {
    const last = merged[merged.length - 1];
    if (last && span.start <= last.end) {
      last.end = Math.max(last.end, span.end);
    } else {
      merged.push({...span});
    }
  }
  return merged;
};

/**
 * The time covered by at least one of the spans, in ms. Two entries at once (a call taken during
 * work) are counted once here, so a day never adds up to more than its 24 hours.
 */
export const coveredMs = (spans: readonly Span[]): number =>
  mergeSpans(spans).reduce((sum, span) => sum + (span.end - span.start), 0);

/** Shorter than this, nothing written down is not worth asking about: a door, a kettle, a stretch of the legs. */
const GAP_MS = 20 * MINUTE_MS;

/**
 * The stretches of a day nothing was recorded for, oldest first: from the first thing recorded to the
 * last, or on the day going on to `now`. What came before the first is the night, not a gap. `known` is
 * time accounted for some other way (a block of sleep or work).
 */
export const gapsIn = (
  day: IsoDay,
  entries: readonly Pick<TimeEntryData, 'startAt' | 'endAt'>[],
  now: number,
  known: readonly Span[] = [],
): Span[] => {
  const {start, end} = daySpan(day);
  const spans = entries.map(entry => spanOf(entry, now));
  if (spans.length === 0) {
    return [];
  }
  const last = now < end ? now : Math.min(end, Math.max(...spans.map(span => span.end)));
  const gaps: Span[] = [];
  let at = Math.max(start, Math.min(...spans.map(span => span.start)));
  for (const next of [...mergeSpans([...spans, ...known]), {start: last, end: last}]) {
    const gap = {start: at, end: Math.min(next.start, last)};
    if (gap.end - gap.start >= GAP_MS) {
      gaps.push(gap);
    }
    at = Math.max(at, next.end);
  }
  return gaps;
};

/** A total for one thing (a category, a task) over a window. */
export interface TimeTotal {
  key: string;
  ms: number;
  /** How many entries it is made of. */
  count: number;
}

/**
 * Each group's time inside `window`, longest first. Overlapping entries each count in full for their
 * own group (the call AND the work); `coveredMs` is the figure for the day itself.
 */
export const totalsBy = <T extends Pick<TimeEntryData, 'startAt' | 'endAt'>>(
  entries: readonly T[],
  keyOf: (entry: T) => string,
  window: Span,
  now: number,
): TimeTotal[] => {
  const totals = new Map<string, TimeTotal>();
  for (const entry of entries) {
    const ms = overlapMs(spanOf(entry, now), window);
    if (ms <= 0) {
      continue;
    }
    const key = keyOf(entry);
    const total = totals.get(key) ?? {key, ms: 0, count: 0};
    total.ms += ms;
    total.count++;
    totals.set(key, total);
  }
  return [...totals.values()].sort((a, b) => b.ms - a.ms || (a.key < b.key ? -1 : 1));
};

/** The time covered on each of `days`, in order. */
export const coveredPerDay = (
  entries: readonly Pick<TimeEntryData, 'startAt' | 'endAt'>[],
  days: readonly IsoDay[],
  now: number,
): number[] => {
  const spans = entries.map(entry => spanOf(entry, now));
  return days.map(day => {
    const window = daySpan(day);
    return coveredMs(
      spans
        .filter(span => overlapMs(span, window) > 0)
        .map(span => ({start: Math.max(span.start, window.start), end: Math.min(span.end, window.end)})),
    );
  });
};

/** Hours and minutes to show for a length of time, to the nearest minute. */
export const hoursAndMinutes = (ms: number): {hours: number; minutes: number} => {
  const total = Math.round(Math.max(0, ms) / MINUTE_MS);
  return {hours: Math.floor(total / 60), minutes: total % 60};
};

/** A running clock: "4:07", then "1:04:07". */
export const clockOf = (ms: number): string => {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  const two = (n: number): string => String(n).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds % 60)}` : `${minutes}:${two(seconds % 60)}`;
};

/** The task list in the order the Today screen shows it. */
export interface ArrangedTasks {
  /** To do now: overdue first, then today's, then those with no day. */
  now: TaskData[];
  /** Planned for a later day, soonest first. */
  later: TaskData[];
  /** Ticked off, the last one first. */
  done: TaskData[];
}

/** Sorts tasks into now, later and done; a day goes by the clock, then the user's own order. Steps stay with their task. */
export const arrangeTasks = (tasks: readonly TaskData[], today: IsoDay): ArrangedTasks => {
  const whole = tasks.filter(task => task.parentId === null);
  const open = whole.filter(task => task.doneAt === null);
  // No day sorts after any day.
  const dayOf = (task: TaskData): string => task.plannedDay ?? '9999';
  const byDay = (a: TaskData, b: TaskData): number =>
    dayOf(a) !== dayOf(b)
      ? dayOf(a) < dayOf(b)
        ? -1
        : 1
      : // No time sorts after any time.
        (a.startMinute ?? 1440) - (b.startMinute ?? 1440) || a.sortOrder - b.sortOrder;
  const isLater = (task: TaskData): boolean => task.plannedDay !== null && task.plannedDay > today;
  return {
    now: open.filter(task => !isLater(task)).sort(byDay),
    later: open.filter(isLater).sort(byDay),
    done: whole.filter(task => task.doneAt !== null).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)),
  };
};

/**
 * What was going on at a moment: of the entries that hold it, the one started last. The database keeps
 * an expense's time to the second, so an entry started in that same second counts.
 */
export const entryAt = <T extends Pick<TimeEntryData, 'startAt' | 'endAt'>>(
  entries: readonly T[],
  moment: number,
): T | null =>
  entries
    .filter(entry => entry.startAt < moment + 1000 && (entry.endAt === null || entry.endAt > moment))
    .reduce<T | null>((last, entry) => (last === null || entry.startAt >= last.startAt ? entry : last), null);

/** How long the time covered in `window` falls in each hour of the day, 0 to 23. */
export const coveredPerHour = (
  entries: readonly Pick<TimeEntryData, 'startAt' | 'endAt'>[],
  window: Span,
  now: number,
): number[] => {
  const hours = Array.from({length: 24}, () => 0);
  for (const span of mergeSpans(
    entries
      .map(entry => spanOf(entry, now))
      .filter(own => overlapMs(own, window) > 0)
      .map(own => ({start: Math.max(own.start, window.start), end: Math.min(own.end, window.end)})),
  )) {
    let at = span.start;
    while (at < span.end) {
      // The next full hour on the clock, so a day with a clock change is still split at its hours.
      const next = new Date(at);
      next.setMinutes(60, 0, 0);
      const until = Math.min(span.end, next.getTime());
      const hour = new Date(at).getHours();
      hours[hour] = (hours[hour] ?? 0) + (until - at);
      at = until;
    }
  }
  return hours;
};
