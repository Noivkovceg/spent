/** The month's report, read anew when a payment is made. Real LokiJS database. */
import {act, waitFor} from '@testing-library/react-native';
import {useMoneyReport} from '../../../../../src/features/reports/hooks/useMoneyReport';
import * as services from '../../../../harness/services';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date('2026-11-06T12:00:00'), advanceTimers: true});
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('has the month beside the same days of the one before, and follows a new payment', async () => {
  await services.createExpense(seed.userId, 'Taxi', 40, '', seed.snacks, '2026-10-02T09:00:00');
  await services.createExpense(seed.userId, 'Taxi', 90, '', seed.snacks, '2026-10-28T09:00:00');
  await services.createExpense(seed.userId, 'Taxi', 30, '', seed.snacks, '2026-11-02T09:00:00');
  const {result} = await renderHookInApp(() => useMoneyReport('2026-11'));
  await waitFor(() => expect(result.current.report?.spent).toBe(30));
  expect(result.current.report?.spentBefore).toBe(40);
  await act(() => services.createExpense(seed.userId, 'Lunch', 12, '', seed.snacks, '2026-11-05T13:00:00'));
  await waitFor(() => expect(result.current.report?.spent).toBe(42));
});
