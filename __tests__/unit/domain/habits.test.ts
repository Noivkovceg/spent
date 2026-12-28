/** Habits: when a day counts as kept, and how much of what was asked was kept. */
import {isKept, keptShare} from '../../../src/domain/habits';
import {shiftIsoDay} from '../../../src/domain/dates';
import type {IsoDay} from '../../../src/domain/types';

const YES_NO = {kind: 'yesNo', target: 1, targetKind: 'atLeast'} as const;
const PAGES = {kind: 'number', target: 20, targetKind: 'atLeast'} as const;
const COFFEE = {kind: 'number', target: 2, targetKind: 'atMost'} as const;

it('a day is kept when it was done, with enough of it or not too much', () => {
  expect(isKept(YES_NO, {state: 'done', value: 1})).toBe(true);
  expect(isKept(YES_NO, {state: 'missed', value: 0})).toBe(false);
  expect(isKept(YES_NO, undefined)).toBe(false);
  expect([19, 20].map(value => isKept(PAGES, {state: 'done', value}))).toEqual([false, true]);
  expect([2, 3].map(value => isKept(COFFEE, {state: 'done', value}))).toEqual([true, false]);
});

describe('the share kept', () => {
  const days: IsoDay[] = Array.from({length: 28}, (_, i) => shiftIsoDay('2026-12-01', i));
  const done = (count: number) => days.slice(0, count).map(day => ({day, state: 'done', value: 1}) as const);

  it('is against what was asked: 6 times in 4 weeks of "3 times a week" is a half', () => {
    expect(keptShare({...YES_NO, times: 3, perDays: 7}, done(6), days)).toBeCloseTo(0.5);
    expect(keptShare({...YES_NO, times: 1, perDays: 1}, done(7), days)).toBeCloseTo(0.25);
  });

  it('is never above all of it, and a skipped day asks for nothing', () => {
    expect(keptShare({...YES_NO, times: 3, perDays: 7}, done(28), days)).toBe(1);
    const skipped = days.slice(14).map(day => ({day, state: 'skipped', value: 0}) as const);
    expect(keptShare({...YES_NO, times: 1, perDays: 1}, [...done(7), ...skipped], days)).toBeCloseTo(0.5);
    expect(keptShare({...YES_NO, times: 1, perDays: 1}, skipped, days.slice(14))).toBeNull();
  });

  it('of a number over several days goes by the sum, whichever days it came on', () => {
    const km = {kind: 'number', target: 10, targetKind: 'atLeast', times: 1, perDays: 7} as const;
    const run = (value: number, i: number) => ({day: days[i] ?? '2026-12-01', state: 'done', value}) as const;
    // 20 of the 40 asked for in four weeks.
    expect(keptShare(km, [run(15, 0), run(5, 20)], days)).toBeCloseTo(0.5);
    expect(keptShare(km, [run(100, 0)], days)).toBe(1);
    // A limit: kept while under it, half gone at one and a half times it, and nothing said is nothing kept.
    const sweets = {...km, targetKind: 'atMost'} as const;
    expect(keptShare(sweets, [run(30, 0)], days)).toBe(1);
    expect(keptShare(sweets, [run(60, 0)], days)).toBeCloseTo(0.5);
    expect(keptShare(sweets, [run(200, 0)], days)).toBe(0);
    expect(keptShare(sweets, [], days)).toBe(0);
  });
});
