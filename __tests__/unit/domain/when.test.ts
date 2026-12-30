/** A part of the week a page of Stats is narrowed to. */
import type {ScreenDay} from '../../../src/domain/screenTime';
import {HOUR_MS, MINUTE_MS, type TimeEntryData} from '../../../src/domain/time';
import {entriesWithin, isPaidIn, readWhen, screenWithin, whenKey} from '../../../src/domain/when';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const NOW = at('2026-11-06', '12:00');
const entry = (day: string, from: string, to: number | null): TimeEntryData => ({
  id: day,
  userId: 'u1',
  taskId: null,
  title: 'Work',
  categoryId: null,
  startAt: at(day, from),
  endAt: to,
});

it('goes through a route as words, and nothing else reads as one', () => {
  for (const when of [
    {weekday: 3, hour: 17},
    {weekday: 0, hour: null},
    {weekday: null, hour: 0},
  ]) {
    expect(readWhen(whenKey(when))).toEqual(when);
  }
  expect([readWhen(undefined), readWhen('-'), readWhen('9-30'), readWhen('x-y')]).toEqual([null, null, null, null]);
});

it('cuts entries down to an hour of every day, or to a weekday past midnight', () => {
  // Monday 2 November 22:30 to Tuesday 23:10.
  const long = [entry('2026-11-02', '22:30', at('2026-11-03', '23:10'))];
  const hour = entriesWithin(long, {weekday: null, hour: 22}, NOW);
  expect(hour.map(({startAt, endAt}) => (endAt ?? 0) - startAt)).toEqual([30 * MINUTE_MS, HOUR_MS]);
  expect(entriesWithin(long, {weekday: 2, hour: null}, NOW)).toEqual([
    {...long[0], startAt: at('2026-11-03', '00:00'), endAt: at('2026-11-03', '23:10')},
  ]);
  expect(entriesWithin(long, {weekday: 1, hour: 9}, NOW)).toEqual([]);
  // What is still going on goes up to now.
  expect(entriesWithin([entry('2026-11-06', '11:30', null)], {weekday: 5, hour: 11}, NOW)[0]?.endAt).toBe(NOW);
});

it('asks a payment for its time only where an hour is meant', () => {
  const monday = new Date('2026-11-02T00:00:00');
  expect(isPaidIn(monday, null, {weekday: 1, hour: null})).toBe(true);
  expect(isPaidIn(monday, null, {weekday: 1, hour: 0})).toBe(false);
  expect(isPaidIn(monday, at('2026-11-02', '09:20'), {weekday: null, hour: 9})).toBe(true);
});

it('cuts the phone’s days, and leaves out apps whose hours were not kept', () => {
  const span = {start: at('2026-11-02', '08:50'), end: at('2026-11-02', '09:20')};
  const days: ScreenDay[] = [
    {
      day: '2026-11-02',
      ms: 30 * MINUTE_MS,
      unlocks: 2,
      spans: [span],
      apps: [
        {app: 'a', name: 'Maps', ms: 30 * MINUTE_MS, opens: 1, spans: [span]},
        {app: 'b', name: 'Old', ms: MINUTE_MS, opens: 1},
      ],
    },
  ];
  const [cut] = screenWithin(days, {weekday: null, hour: 9});
  expect(cut?.ms).toBe(20 * MINUTE_MS);
  expect(cut?.apps.map(({name, ms}) => [name, ms])).toEqual([['Maps', 20 * MINUTE_MS]]);
  expect(screenWithin(days, {weekday: 1, hour: null})).toEqual(days);
  expect(screenWithin(days, {weekday: 2, hour: null})).toEqual([]);
});
