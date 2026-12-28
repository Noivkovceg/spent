/** What the recorded time says of a habit's days. */
import {timedValues} from '../../../src/domain/habitTimers';
import type {TimeEntryData} from '../../../src/domain/time';

const DAYS = ['2026-12-01', '2026-12-02'] as const;
const at = (day: string, clock: string) => new Date(`${day}T${clock}:00`).getTime();
const NOW = at('2026-12-02', '20:00');
const entry = (startAt: number, endAt: number | null, over: Partial<TimeEntryData> = {}): TimeEntryData => ({
  id: String(startAt),
  userId: 'u1',
  title: 'Reading',
  startAt,
  endAt,
  taskId: null,
  categoryId: null,
  ...over,
});
const READING = {
  title: 'Reading',
  kind: 'yesNo',
  timerBy: 'title',
  timerTitle: '',
  categoryId: null,
  timerMinutes: 20,
} as const;

it('ticks a day once the minutes are reached, several sessions together', () => {
  const morning = entry(at(DAYS[0], '08:00'), at(DAYS[0], '08:12'));
  expect(timedValues(READING, [morning], DAYS, NOW)).toEqual([null, null]);
  const evening = entry(at(DAYS[0], '21:00'), at(DAYS[0], '21:08'), {title: ' reading '});
  expect(timedValues(READING, [morning, evening], DAYS, NOW)).toEqual([1, null]);
});

it('counts a session over midnight for each day, and one that still runs up to now', () => {
  const late = entry(at(DAYS[0], '23:30'), at(DAYS[1], '00:10'));
  expect(timedValues(READING, [late], DAYS, NOW)).toEqual([1, null]);
  expect(timedValues(READING, [late, entry(at(DAYS[1], '19:50'), null)], DAYS, NOW)).toEqual([1, 1]);
});

it('goes by another title or by the category when told so, and by nothing when not', () => {
  const work = [entry(at(DAYS[0], '09:00'), at(DAYS[0], '10:00'), {title: 'Report', categoryId: 'work'})];
  expect(timedValues({...READING, timerTitle: 'report'}, work, DAYS, NOW)).toEqual([1, null]);
  expect(timedValues({...READING, timerBy: 'category', categoryId: 'work'}, work, DAYS, NOW)).toEqual([1, null]);
  expect(timedValues({...READING, timerBy: 'category'}, work, DAYS, NOW)).toEqual([null, null]);
  expect(timedValues({...READING, timerBy: 'none', title: 'Report'}, work, DAYS, NOW)).toEqual([null, null]);
});

it('a number habit gets the minutes themselves; two timers at once are one stretch of time', () => {
  const both = [entry(at(DAYS[0], '09:00'), at(DAYS[0], '10:00')), entry(at(DAYS[0], '09:30'), at(DAYS[0], '10:15'))];
  expect(timedValues({...READING, kind: 'number'}, both, DAYS, NOW)).toEqual([75, null]);
});

it('no time at all ticks nothing, also when no minutes were asked for', () => {
  expect(timedValues({...READING, timerMinutes: 0}, [], DAYS, NOW)).toEqual([null, null]);
});
