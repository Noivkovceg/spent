/** A month's goals with how far they are (Spent, stage 4). Real LokiJS database, 19 November 2026. */
import {act} from '@testing-library/react-native';
import {useMonthGoals} from '../../../../../src/features/review/hooks/useMonthGoals';
import {createMonthGoal} from '../../../../../src/data/services/goalService';
import * as reviewService from '../../../../../src/data/services/reviewService';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';
import {createExpense} from '../../../../harness/services';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
/** Lets the reads and writes that wait finish. */
const settle = (ms = 100) => act(() => jest.advanceTimersByTimeAsync(ms));

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-19', '09:00'), advanceTimers: true});
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('a month with no goals reads nothing else', async () => {
  const rows = jest.spyOn(reviewService, 'getGoalRows');
  const {result} = await renderHookInApp(() => useMonthGoals('2026-11'));
  await settle();
  expect(result.current).toEqual([]);
  expect(rows).not.toHaveBeenCalled();
});

it('counts what is there, and again after a new payment', async () => {
  const pay = (date: string) => createExpense(seed.userId, 'Taxi', 7, '', seed.snacks, date);
  await pay('2026-11-03T08:40:00');
  await pay('2026-10-31T08:40:00');
  await createMonthGoal(seed.userId, '2026-11', {
    kind: 'count',
    direction: 'atMost',
    title: 'Taxi',
    categoryId: null,
    habitId: null,
    target: 8,
    baseline: 14,
  });
  const {result} = await renderHookInApp(() => useMonthGoals('2026-11'));
  await settle();
  expect(result.current).toMatchObject([{value: 1, standing: 'onPace', over: false}]);
  await act(async () => {
    await pay('2026-11-19T08:40:00');
  });
  await settle();
  expect(result.current).toMatchObject([{value: 2}]);
});
