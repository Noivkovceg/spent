/** Months side by side in time, phone and habits. */
import {monthByMonth} from '../../../src/domain/monthByMonth';
import type {DayRows} from '../../../src/domain/goTogether';
import type {HabitData, HabitEntryData} from '../../../src/domain/habits';
import {HOUR_MS, type TimeEntryData} from '../../../src/domain/time';
import {daysOf, type Period} from '../../../src/domain/period';
import type {IsoDay} from '../../../src/domain/types';

const NOTHING: DayRows = {payments: [], refunds: [], entries: [], habits: [], habitEntries: [], screen: []};
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const HABIT = {
  id: 'walk',
  title: 'Evening walk',
  kind: 'yesNo',
  times: 1,
  perDays: 1,
  target: 1,
  targetKind: 'atLeast',
  archivedAt: null,
} as HabitData; // what is read of a habit

const OCTOBER: Period = {start: '2026-10-01', next: '2026-11-01'};
const NOVEMBER: Period = {start: '2026-11-01', next: '2026-12-01'};
const TODAY: IsoDay = '2026-11-11';
const compare = (rows: Partial<DayRows>) =>
  monthByMonth({...NOTHING, ...rows}, [OCTOBER, NOVEMBER], TODAY, at(TODAY, '12:00'));
const done = (days: readonly IsoDay[]): HabitEntryData[] =>
  days.map(day => ({id: day, habitId: 'walk', day, state: 'done', value: 1, source: 'hand', note: ''}));

it('counts two timers at once once, and a night over the month’s end in both months', () => {
  const entries = [
    {startAt: at('2026-10-05', '09:00'), endAt: at('2026-10-05', '11:00')},
    {startAt: at('2026-10-05', '10:00'), endAt: at('2026-10-05', '12:00')},
    {startAt: at('2026-10-31', '23:00'), endAt: at('2026-11-01', '02:00')},
  ].map(times => times as TimeEntryData);
  expect(compare({entries}).map(({ms}) => ms / HOUR_MS)).toEqual([4, 2]);
});

it('takes an average day with the phone, or none where no day is known', () => {
  const day = (date: IsoDay, hours: number) => ({day: date, ms: hours * HOUR_MS, unlocks: 0, spans: [], apps: []});
  expect(
    compare({screen: [day('2026-11-02', 2), day('2026-11-03', 4), day(TODAY, 1)]}).map(({phoneMs}) => phoneMs),
  ).toEqual([null, 3 * HOUR_MS]);
});

it('holds a habit to the days since it began, and not to today', () => {
  // Begun on the 22nd: 10 days asked in October, 5 kept; all ten whole days of November kept.
  const kept = [...daysOf(OCTOBER).slice(21, 26), ...daysOf(NOVEMBER).slice(0, 10)];
  expect(compare({habits: [HABIT], habitEntries: done(kept)}).map(one => one.kept)).toEqual([0.5, 1]);
});

it('says nothing of a habit just begun, or given up', () => {
  const rows = {habits: [HABIT], habitEntries: done(['2026-11-08', '2026-11-09'])};
  expect(compare(rows)[1]?.kept).toBeNull();
  const old = {habits: [{...HABIT, archivedAt: 1}], habitEntries: done(daysOf(OCTOBER))};
  expect(compare(old)[0]?.kept).toBeNull();
});
