/** When a day with the phone usually begins and ends. */
import {phoneHabits} from '../../../src/domain/phoneHabits';
import type {ScreenDay} from '../../../src/domain/screenTime';
import {HOUR_MS} from '../../../src/domain/time';
import type {IsoDay} from '../../../src/domain/types';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const day = (date: IsoDay, ...uses: Array<[string, string]>): ScreenDay => ({
  day: date,
  ms: 0,
  unlocks: 0,
  apps: [],
  spans: uses.map(([from, to]) => ({start: at(date, from), end: at(date, to)})),
});
const minutes = (hour: number, minute = 0): number => hour * 60 + minute;

it('counts what is after midnight to the evening before', () => {
  const days = [
    day('2026-11-02', ['07:00', '07:10'], ['23:00', '23:30']),
    day('2026-11-03', ['00:20', '00:40'], ['08:00', '08:10'], ['22:00', '22:30']),
    day('2026-11-04', ['09:00', '09:10']),
  ];
  const habits = phoneHabits(days, '2026-11-04');
  expect(habits.picked).toBe(minutes(8));
  // The 2nd ended at 0:40, the 3rd at 22:30; the 4th is not over.
  expect(habits.put).toBe(minutes(22, 30));
  expect(habits.away).toBe(at('2026-11-02', '23:00') - at('2026-11-02', '07:10'));
});

it('a usual end past midnight is told as a time of day', () => {
  const days = [day('2026-11-02', ['10:00', '10:10']), day('2026-11-03', ['00:20', '00:40'])];
  expect(phoneHabits(days, '2026-11-05').put).toBe(40);
});

it('does not claim an evening whose night is not known', () => {
  expect(phoneHabits([day('2026-11-02', ['10:00', '10:10'], ['12:10', '12:20'])], '2026-11-05')).toEqual({
    picked: minutes(10),
    put: null,
    away: 2 * HOUR_MS,
  });
  expect(phoneHabits([], '2026-11-05')).toEqual({picked: null, put: null, away: null});
});
