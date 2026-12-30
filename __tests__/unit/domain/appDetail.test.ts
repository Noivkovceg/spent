/** One app over some days: how long, on which days, when, and during what. */
import {appDetail} from '../../../src/domain/appDetail';
import type {ScreenDay} from '../../../src/domain/screenTime';
import {HOUR_MS, MINUTE_MS, type TimeEntryData} from '../../../src/domain/time';
import type {IsoDay} from '../../../src/domain/types';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const day = (date: IsoDay, from: string, to: string, timed = true): ScreenDay => {
  const span = {start: at(date, from), end: at(date, to)};
  return {
    day: date,
    ms: span.end - span.start,
    unlocks: 1,
    spans: [span],
    apps: [{app: 'chat', name: 'Chat', ms: span.end - span.start, opens: 3, ...(timed ? {spans: [span]} : {})}],
  };
};
const entry = (title: string, date: string, from: string, to: string): TimeEntryData =>
  // What the page reads of an entry.
  ({id: title + from, title, categoryId: null, startAt: at(date, from), endAt: at(date, to)}) as TimeEntryData;
const ALL: IsoDay[] = ['2026-11-02', '2026-11-03', '2026-11-04'];
const about = (days: ScreenDay[], entries: TimeEntryData[] = []) =>
  appDetail(
    {app: 'chat', name: 'Chat'},
    {days, before: [], entries},
    {start: '2026-11-02', next: '2026-11-05'},
    ALL,
    '2026-11-05',
    at('2026-11-05', '09:00'),
  );

it('adds up the days known, and draws every one', () => {
  const detail = about([day('2026-11-02', '09:00', '10:00'), day('2026-11-03', '21:00', '21:30')]);
  expect([detail.ms, detail.perDayMs, detail.beforePerDayMs, detail.opens]).toEqual([
    90 * MINUTE_MS,
    45 * MINUTE_MS,
    null,
    6,
  ]);
  expect(detail.days.map(({ms}) => ms / MINUTE_MS)).toEqual([60, 30, 0]);
  expect([detail.hours?.[9], detail.hours?.[21]]).toEqual([HOUR_MS, HOUR_MS / 2]);
});

it('says what was timed meanwhile, two timers over one another once each, and the rest as nothing timed', () => {
  const {beside} = about(
    [day('2026-11-02', '09:00', '10:00')],
    [
      entry('Study', '2026-11-02', '09:00', '09:30'),
      entry('study', '2026-11-02', '09:20', '09:40'),
      entry('Music', '2026-11-02', '09:30', '09:40'),
      entry('Lunch', '2026-11-02', '13:00', '14:00'),
    ],
  );
  expect(beside.map(({key, title, ms}) => [key, title, ms / MINUTE_MS])).toEqual([
    ['study', 'study', 40],
    ['music', 'Music', 10],
    [null, '', 20],
  ]);
});

it('does not guess the hours when a day was kept without them', () => {
  const detail = about([day('2026-11-02', '09:00', '10:00'), day('2026-11-03', '21:00', '21:30', false)]);
  expect([detail.hours, detail.beside]).toEqual([null, []]);
  expect(detail.ms).toBe(90 * MINUTE_MS);
});

it('an app never opened has nothing', () => {
  expect(about([])).toMatchObject({ms: 0, perDayMs: null, hours: null, beside: []});
});
