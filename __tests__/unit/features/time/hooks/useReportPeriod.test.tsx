/** The week or month two pages of Stats share: never past now, and the whole one before it to compare with. */
import {act} from '@testing-library/react-native';
import {useReportPeriod} from '../../../../../src/features/time/hooks/useReportPeriod';
import type {IsoDay} from '../../../../../src/domain/types';
import {weekStartPreference} from '../../../../../src/platform/weekStart';
import {renderHookInApp} from '../../../../harness/render';

let weekStart: ReturnType<typeof weekStartPreference.get>;
beforeEach(() => {
  jest.useFakeTimers({now: new Date(2026, 10, 6, 12), advanceTimers: true}); // a Friday
  weekStart = weekStartPreference.get();
  weekStartPreference.set('monday');
});
afterEach(() => {
  weekStartPreference.set(weekStart);
  jest.useRealTimers();
});

it('goes back and forth, no later than now, with the one before beside it', async () => {
  const {result} = await renderHookInApp(() => useReportPeriod());
  expect(result.current.period.period).toEqual({start: '2026-11-02', next: '2026-11-09'});
  expect(result.current.before).toEqual({start: '2026-10-26', next: '2026-11-02'});
  await act(async () => result.current.shift(1));
  expect(result.current.back).toBe(0);
  await act(async () => result.current.shift(-1));
  expect(result.current.period.period.start).toBe('2026-10-26');
  // Another length begins at now.
  await act(async () => result.current.chooseLength('month'));
  expect([result.current.back, result.current.period.period.start, result.current.before.start]).toEqual([
    0,
    '2026-11-01',
    '2026-10-01',
  ]);
});

it('opens the week it is asked for, also when a month was open', async () => {
  let asked: {week: IsoDay} | undefined;
  const {result, rerender} = await renderHookInApp(() => useReportPeriod(asked));
  await act(async () => result.current.chooseLength('month'));
  asked = {week: '2026-10-26'};
  await rerender(undefined);
  expect([result.current.length, result.current.back]).toEqual(['week', 1]);
});
