/** A task's plan in words (Spent, stage 4), in the app's own English. */
import {i18n} from '../../../src/i18n';
import {lengthWords, listWords, repeatOf, repeatWords, weekdayWords} from '../../../src/i18n/planWords';
import {EVERY_DAY, bitOf} from '../../../src/domain/weekdays';
import type {TaskRepeat} from '../../../src/domain/taskRepeat';

const {t} = i18n;
/** Friday 6 November 2026. */
const FRIDAY = '2026-11-06';
const words = (repeat: TaskRepeat, day: `${number}-${number}-${number}` = FRIDAY) => repeatWords(repeat, day, t);

it('a list reads as one would say it', () => {
  expect(listWords([], t)).toBe('');
  expect(listWords(['Monday'], t)).toBe('Monday');
  expect(listWords(['Monday', 'Thursday'], t)).toBe('Monday and Thursday');
  expect(listWords(['Monday', 'Tuesday', 'Thursday'], t)).toBe('Monday, Tuesday and Thursday');
  expect(weekdayWords(bitOf(4) + bitOf(1), t)).toBe('Monday and Thursday');
});

it('every repeat is one plain sentence', () => {
  expect(words({every: 1, unit: 'day', days: null})).toBe('Every day');
  expect(words({every: 3, unit: 'day', days: null})).toBe('Every 3 days');
  expect(words({every: 2, unit: 'week', days: bitOf(1) + bitOf(4)})).toBe('Every 2 weeks on Monday and Thursday');
  // With no weekday chosen it is the day's own; all seven are every day.
  expect(words({every: 1, unit: 'week', days: null})).toBe('Every week on Friday');
  expect(words({every: 1, unit: 'week', days: EVERY_DAY})).toBe('Every day');
  expect(words({every: 1, unit: 'month', days: null})).toBe('Every month on day 6');
  expect(words({every: 2, unit: 'month', days: 31}, '2026-11-30')).toBe('Every 2 months on day 31, or on the last day');
  expect(words({every: 1, unit: 'year', days: null})).toBe('Every year on Nov 6');
});

it('a task that happens once has no repeat', () => {
  expect(repeatOf({repeatEvery: null, repeatUnit: null, repeatDays: null})).toBeNull();
  expect(repeatOf({repeatEvery: 2, repeatUnit: 'week', repeatDays: 2})).toEqual({every: 2, unit: 'week', days: 2});
});

it('a length says hours only when there are some', () => {
  expect([45, 60, 90].map(minutes => lengthWords(minutes, t))).toEqual(['45 min', '1 h', '1 h 30 min']);
});
