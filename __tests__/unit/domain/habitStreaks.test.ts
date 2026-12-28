/** Days in a row: what makes a streak, which are the best, and whether one is still going. */
import {habitDays, type HabitRule, type HabitSaid} from '../../../src/domain/habitDays';
import {bestStreaks, currentStreak, habitStreaks} from '../../../src/domain/habitStreaks';
import type {HabitState} from '../../../src/domain/habits';
import type {IsoDay} from '../../../src/domain/types';

const DAILY: HabitRule = {kind: 'yesNo', target: 1, targetKind: 'atLeast', times: 1, perDays: 1};
const day = (date: number): IsoDay => `2026-12-${String(date).padStart(2, '0')}` as IsoDay;
const daysOf = (said: Record<number, HabitState>, until: number, rule = DAILY) => {
  const entries = Object.entries(said).map(([date, state]): HabitSaid => ({day: day(Number(date)), state, value: 1}));
  const days = habitDays(rule, entries, day(until));
  if (!days) {
    throw new Error('nothing said');
  }
  return days;
};

it('lists them from the first, broken by a day not kept', () => {
  expect(habitStreaks(daysOf({1: 'done', 2: 'done', 4: 'done', 5: 'missed', 6: 'done'}, 7))).toEqual([
    {first: day(1), last: day(2), length: 2},
    {first: day(4), last: day(4), length: 1},
    {first: day(6), last: day(6), length: 1},
  ]);
});

it('a skipped day does not break one, but does not begin or end one', () => {
  const days = daysOf({1: 'skipped', 2: 'done', 3: 'skipped', 4: 'done', 5: 'skipped'}, 6);
  expect(habitStreaks(days)).toEqual([{first: day(2), last: day(4), length: 3}]);
});

it('the days in between count for a habit asked less than daily', () => {
  const weekly = {...DAILY, times: 1, perDays: 7};
  expect(habitStreaks(daysOf({1: 'done', 8: 'done'}, 20, weekly))).toEqual([
    {first: day(1), last: day(14), length: 14},
  ]);
});

it('the best are the longest, and of two as long the later', () => {
  const streaks = habitStreaks(daysOf({1: 'done', 3: 'done', 4: 'done', 6: 'done', 8: 'done', 9: 'done'}, 10));
  expect(bestStreaks(streaks, 3).map(streak => streak.first)).toEqual([day(8), day(3), day(6)]);
});

it('one is still going when only today is open, or skipped days came since', () => {
  expect(currentStreak(daysOf({1: 'done', 2: 'done'}, 2), day(2))?.length).toBe(2);
  expect(currentStreak(daysOf({1: 'done', 2: 'done'}, 3), day(3))?.length).toBe(2);
  expect(currentStreak(daysOf({1: 'done', 2: 'done', 3: 'skipped'}, 4), day(4))?.length).toBe(2);
  expect(currentStreak(daysOf({1: 'done', 2: 'done'}, 4), day(4))).toBeNull();
  expect(currentStreak(daysOf({1: 'done', 2: 'missed'}, 2), day(2))).toBeNull();
  expect(currentStreak(daysOf({1: 'missed'}, 2), day(2))).toBeNull();
});
