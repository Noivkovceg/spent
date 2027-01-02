/** Which year is looked back on (Spent): never one to come, nor one before anything was written down. */
import {act} from '@testing-library/react-native';
import {useYearReview} from '../../../../../src/features/review/hooks/useYearReview';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';
import {createCategory, createExpense} from '../../../../harness/services';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const settle = () => act(() => jest.advanceTimersByTimeAsync(300));
beforeEach(() => jest.useFakeTimers({now: new Date(2026, 5, 10, 12), advanceTimers: true}));
afterEach(() => jest.useRealTimers());

it('steps between the first year with a record and this one', async () => {
  const {userId} = await seedAccounts();
  const food = await createCategory('Groceries', userId, 'pizza', '#AA5500', 'expense');
  await createExpense(userId, 'Bread', 100, '', food, '2025-01-10T10:00:00');
  await createExpense(userId, 'Bread', 500, '', food, '2025-11-10T10:00:00');
  await createExpense(userId, 'Bread', 70, '', food, '2026-02-10T10:00:00');
  const {result} = await renderHookInApp(() => useYearReview(2040));
  await settle();
  expect(result.current).toMatchObject({year: 2026, running: true, canGoForward: false});
  // Last November is not held against a June.
  expect(result.current.review?.money).toMatchObject({spent: 70, spentBefore: 100});
  await act(async () => result.current.shift(-1));
  await settle();
  expect(result.current).toMatchObject({year: 2025, running: false, canGoForward: true});
  expect(result.current.review?.money).toMatchObject({spent: 600, spentBefore: null});
  await act(async () => result.current.shift(-1));
  await settle();
  expect(result.current.year).toBe(2025);
});
