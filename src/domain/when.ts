import type {ScreenDay} from './screenTime';
import {coveredMs, spanOf, type Span, type TimeEntryData} from './time';

/** A part of the week a page of Stats is narrowed to: a weekday, an hour of the day, or an hour of one weekday. Pure. */
export interface When {
  /** 0 for Sunday; null for all of them. */
  weekday: number | null;
  /** 0 to 23; null for the whole day. */
  hour: number | null;
}

/** As a route's params carry it: "3-17", "3-" or "-17". */
export const whenKey = ({weekday, hour}: When): string => `${weekday ?? ''}-${hour ?? ''}`;

const numberIn = (part: string | undefined, most: number): number | null =>
  part !== undefined && /^\d+$/.test(part) && Number(part) <= most ? Number(part) : null;

/** Reads whenKey's words back; null when nothing is narrowed. */
export const readWhen = (key: string | undefined): When | null => {
  const [weekday, hour] = (key ?? '').split('-');
  const when = {weekday: numberIn(weekday, 6), hour: numberIn(hour, 23)};
  return when.weekday === null && when.hour === null ? null : when;
};

const isIn = (moment: Date, {weekday, hour}: When): boolean =>
  (weekday === null || moment.getDay() === weekday) && (hour === null || moment.getHours() === hour);

/** Whether a payment falls in it; `moment` is null where only its day is known. */
export const isPaidIn = (day: Date, moment: number | null, when: When): boolean =>
  when.hour === null ? isIn(day, when) : moment !== null && isIn(new Date(moment), when);

/** The parts of a stretch that fall in it. */
const partsIn = ({start, end}: Span, when: When): Span[] => {
  const parts: Span[] = [];
  let at = start;
  while (at < end) {
    // The next full hour on the clock, as coveredPerHour goes.
    const next = new Date(at);
    next.setMinutes(60, 0, 0);
    const until = Math.min(end, next.getTime());
    if (isIn(new Date(at), when)) {
      const last = parts[parts.length - 1];
      if (last?.end === at) {
        last.end = until;
      } else {
        parts.push({start: at, end: until});
      }
    }
    at = until;
  }
  return parts;
};

/** Time entries cut down to it. One may give several, each under the entry's own id. */
export const entriesWithin = (entries: readonly TimeEntryData[], when: When, now: number): TimeEntryData[] =>
  entries.flatMap(entry =>
    partsIn(spanOf(entry, now), when).map(({start, end}) => ({...entry, startAt: start, endAt: end})),
  );

/** The phone's days cut down to it. Apps whose hours were not kept are left out of an hour. */
export const screenWithin = (days: readonly ScreenDay[], when: When): ScreenDay[] =>
  days
    .filter(({day}) => when.weekday === null || new Date(`${day}T12:00:00`).getDay() === when.weekday)
    .map(day => {
      if (when.hour === null) {
        return day;
      }
      const cut = (spans: readonly Span[]): Span[] => spans.flatMap(span => partsIn(span, when));
      const spans = cut(day.spans);
      return {
        ...day,
        spans,
        ms: coveredMs(spans),
        apps: day.apps
          .map(app => {
            const own = cut(app.spans ?? []);
            return {...app, spans: own, ms: coveredMs(own), opens: own.length};
          })
          .filter(({ms}) => ms > 0)
          .sort((a, b) => b.ms - a.ms),
      };
    });
