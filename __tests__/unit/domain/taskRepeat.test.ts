/** When a repeating task comes round again. */
import {firstRepeatDay, nextTaskDay, type TaskRepeat} from '../../../src/domain/taskRepeat';
import {bitOf} from '../../../src/domain/weekdays';
import type {IsoDay} from '../../../src/domain/types';

// 28 December 2026 is a Monday.
it.each<[string, TaskRepeat, IsoDay, IsoDay, IsoDay]>([
  ['every day', {every: 1, unit: 'day', days: null}, '2026-12-28', '2026-12-28', '2026-12-29'],
  [
    'every 3 days, done late: on its own days',
    {every: 3, unit: 'day', days: null},
    '2026-12-01',
    '2026-12-05',
    '2026-12-07',
  ],
  ['done early: still the one after', {every: 1, unit: 'week', days: null}, '2026-12-28', '2026-12-20', '2027-01-04'],
  [
    'every week on Mon and Thu',
    {every: 1, unit: 'week', days: bitOf(1) + bitOf(4)},
    '2026-12-28',
    '2026-12-28',
    '2026-12-31',
  ],
  [
    'every 2 weeks on Mon and Thu',
    {every: 2, unit: 'week', days: bitOf(1) + bitOf(4)},
    '2026-12-31',
    '2026-12-31',
    '2027-01-11',
  ],
  [
    'Sunday ends the week, not starts it',
    {every: 2, unit: 'week', days: bitOf(0)},
    '2027-01-03',
    '2027-01-03',
    '2027-01-17',
  ],
  ['the 31st in a short month', {every: 1, unit: 'month', days: 31}, '2027-01-31', '2027-01-31', '2027-02-28'],
  ['and the 31st again after it', {every: 1, unit: 'month', days: 31}, '2027-02-28', '2027-02-28', '2027-03-31'],
  ['a month over the new year', {every: 1, unit: 'month', days: null}, '2026-12-28', '2026-12-28', '2027-01-28'],
  ['29 February, every year', {every: 1, unit: 'year', days: 29}, '2024-02-29', '2024-02-29', '2025-02-28'],
  ['29 February, back in a leap year', {every: 1, unit: 'year', days: 29}, '2027-02-28', '2027-02-28', '2028-02-29'],
])('%s', (_name, repeat, from, done, next) => {
  expect(nextTaskDay(repeat, from, done)).toBe(next);
});

it('a weekly task is first for the first of its weekdays; any other for the day it was given', () => {
  // Tuesday 3 November 2026; Monday is 2, Thursday 16.
  expect(firstRepeatDay({every: 2, unit: 'week', days: 18}, '2026-11-03')).toBe('2026-11-05');
  expect(firstRepeatDay({every: 1, unit: 'week', days: 4}, '2026-11-03')).toBe('2026-11-03');
  expect(firstRepeatDay({every: 1, unit: 'week', days: null}, '2026-11-03')).toBe('2026-11-03');
  expect(firstRepeatDay({every: 1, unit: 'month', days: 14}, '2026-11-03')).toBe('2026-11-03');
});
