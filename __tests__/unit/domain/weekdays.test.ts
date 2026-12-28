/** Weekdays as one number (schema v8). */
import {
  EVERY_DAY,
  NO_DAYS,
  WEEKEND,
  WORK_DAYS,
  bitOf,
  fallsOn,
  hasWeekday,
  toggleWeekday,
  weekFrom,
  weekdayOf,
} from '../../../src/domain/weekdays';
import type {IsoDay} from '../../../src/domain/types';

const THURSDAY: IsoDay = '2026-11-05';
const SATURDAY: IsoDay = '2026-11-07';

it('knows the weekday of a day', () => {
  expect(weekdayOf(THURSDAY)).toBe(4);
  expect(weekdayOf('2026-11-08')).toBe(0);
});

it('work days and the weekend make every day', () => {
  expect(WORK_DAYS + WEEKEND).toBe(EVERY_DAY);
  expect([fallsOn(WORK_DAYS, THURSDAY), fallsOn(WORK_DAYS, SATURDAY)]).toEqual([true, false]);
  expect([fallsOn(WEEKEND, THURSDAY), fallsOn(WEEKEND, SATURDAY)]).toEqual([false, true]);
});

it('a weekday goes in and out of the set', () => {
  const tuesday = toggleWeekday(NO_DAYS, 2);
  expect(tuesday).toBe(bitOf(2));
  expect([hasWeekday(tuesday, 2), hasWeekday(tuesday, 3)]).toEqual([true, false]);
  expect(toggleWeekday(tuesday, 2)).toBe(NO_DAYS);
});

it("a week runs from the user's first day", () => {
  expect(weekFrom(1)).toEqual([1, 2, 3, 4, 5, 6, 0]);
  expect(weekFrom(6)).toEqual([6, 0, 1, 2, 3, 4, 5]);
});
