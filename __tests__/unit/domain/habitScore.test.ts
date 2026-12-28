/** The strength score, against Loop's formula worked by hand. */
import {habitDays, type HabitRule, type HabitSaid} from '../../../src/domain/habitDays';
import {daysForScore, habitScores} from '../../../src/domain/habitScore';
import {dayOfNumber, dayNumberOf} from '../../../src/domain/dayNumber';
import type {HabitState} from '../../../src/domain/habits';

const DAILY: HabitRule = {kind: 'yesNo', target: 1, targetKind: 'atLeast', times: 1, perDays: 1};
const START = dayNumberOf('2026-01-01');

/** The scores of days said one after another from 1 January 2026. */
const scoresOf = (rule: HabitRule, said: Array<number | HabitState>): number[] => {
  const entries = said.map((what, i): HabitSaid => ({
    day: dayOfNumber(START + i),
    ...(typeof what === 'number' ? {state: 'done', value: what} : {state: what, value: 0}),
  }));
  const days = habitDays(rule, entries, dayOfNumber(START + said.length - 1));
  return days ? habitScores(rule, days) : [];
};
const lastOf = (scores: number[]): number => scores[scores.length - 1] ?? Number.NaN;
const times = <T>(count: number, what: T): T[] => Array.from({length: count}, () => what);

// m for a daily habit: 0.5 ^ (1 / 13) = 0.948078
const M = 0.948078;

it('a daily habit gains what is left times 1 - m each day it is done', () => {
  const scores = scoresOf(DAILY, [1, 1, 1]);
  expect(scores[0]).toBeCloseTo(1 - M, 5);
  expect(scores[1]).toBeCloseTo(1 - M ** 2, 5);
  expect(scores[2]).toBeCloseTo(1 - M ** 3, 5);
});

it('thirteen days done are half of all, and thirteen missed halve it again', () => {
  expect(lastOf(scoresOf(DAILY, times(13, 1)))).toBeCloseTo(0.5, 10);
  expect(lastOf(scoresOf(DAILY, [...times(13, 1), ...times(13, 'missed' as const)]))).toBeCloseTo(0.25, 10);
});

it('a skipped day changes nothing', () => {
  const scores = scoresOf(DAILY, [1, 1, 'skipped', 'skipped', 1]);
  expect(scores[2]).toBe(scores[1]);
  expect(scores[3]).toBe(scores[1]);
  expect(scores[4]).toBeCloseTo(1 - M ** 3, 5);
});

it('three times a week kept every week climbs to full strength, whichever days it is', () => {
  const rule = {...DAILY, times: 3, perDays: 7};
  const week = [1, 'missed', 1, 'missed', 1, 'missed', 'missed'] as const;
  const other = ['missed', 1, 1, 'missed', 'missed', 'missed', 1] as const;
  const weeks = Array.from({length: 60}, (_, i) => (i % 2 === 0 ? week : other)).flat();
  expect(lastOf(scoresOf(rule, weeks))).toBeGreaterThan(0.95);
  // Half as often: about half as strong.
  const once = Array.from({length: 60}, (_, i) => (i % 2 === 0 ? week : times(7, 'missed' as const))).flat();
  expect(lastOf(scoresOf(rule, once))).toBeGreaterThan(0.4);
  expect(lastOf(scoresOf(rule, once))).toBeLessThan(0.6);
});

it('the first day of three a week counts for a sixth: two weeks are looked at together', () => {
  const m = 0.5 ** (Math.sqrt(3 / 7) / 13);
  expect(scoresOf({...DAILY, times: 3, perDays: 7}, [1])[0]).toBeCloseTo((1 - m) / 6, 10);
});

it('a number counts by its share of the target, never more than all of it', () => {
  const pages: HabitRule = {...DAILY, kind: 'number', target: 20};
  expect(scoresOf(pages, [10])[0]).toBeCloseTo(0.5 * (1 - M), 5);
  expect(scoresOf(pages, [50])[0]).toBeCloseTo(1 - M, 5);
  expect(scoresOf({...pages, target: 0}, [0])[0]).toBeCloseTo(1 - M, 5);
});

it('a limit starts whole, stays whole up to it, and counts for nothing at twice as much', () => {
  const coffee: HabitRule = {...DAILY, kind: 'number', target: 2, targetKind: 'atMost'};
  expect(scoresOf(coffee, [2])[0]).toBeCloseTo(1, 10);
  expect(scoresOf(coffee, [3])[0]).toBeCloseTo(M + 0.5 * (1 - M), 5);
  expect(scoresOf(coffee, [4])[0]).toBeCloseTo(M, 5);
  expect(scoresOf(coffee, [9])[0]).toBeCloseTo(M, 5);
  expect(scoresOf({...coffee, target: 0}, [0])[0]).toBeCloseTo(1, 10);
  expect(scoresOf({...coffee, target: 0}, [1])[0]).toBeCloseTo(M, 5);
});

it('a number wanted over a week goes by the week together', () => {
  const run: HabitRule = {...DAILY, kind: 'number', target: 10, perDays: 7};
  const m = 0.5 ** (Math.sqrt(1 / 7) / 13);
  const scores = scoresOf(run, [4, 6]);
  expect(scores[0]).toBeCloseTo(0.4 * (1 - m), 10);
  expect(scores[1]).toBeCloseTo(0.4 * (1 - m) * m + (1 - m), 10);
});

it('the days a list reads give the same strength as the whole history, to a thousandth', () => {
  for (const rule of [DAILY, {...DAILY, times: 2, perDays: 7}, {...DAILY, times: 1, perDays: 30}]) {
    const step = Math.max(1, Math.round(rule.perDays / rule.times));
    const all = Array.from({length: 1500}, (_, i): number | HabitState => (i % step === 0 ? 1 : 'missed'));
    const recent = all.slice(-daysForScore(rule));
    expect(Math.abs(lastOf(scoresOf(rule, all)) - lastOf(scoresOf(rule, recent)))).toBeLessThan(0.002);
  }
});

it('ten years of days are worked out in a moment', () => {
  const rule = {...DAILY, times: 3, perDays: 7};
  const all = Array.from({length: 3650}, (_, i): number | HabitState => (i % 2 === 0 ? 1 : 'missed'));
  const start = performance.now();
  scoresOf(rule, all);
  expect(performance.now() - start).toBeLessThan(250);
});
