/** One thing over six months, and the month looked at. Real LokiJS database. */
import {act, waitFor} from '@testing-library/react-native';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {useMoneyDetail} from '../../../../../src/features/reports/hooks/useMoneyDetail';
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

it('shows the month asked for, then the one picked', async () => {
  const at = (clock: string): number => new Date(`2026-11-02T${clock}:00`).getTime();
  const work = await createTimeEntry(seed.userId, {title: 'Work', startAt: at('08:00'), endAt: at('10:00')});
  await services.createExpense(seed.userId, 'Taxi home', 40, '', seed.snacks, '2026-10-02T09:00:00');
  await services.createExpense(seed.userId, 'Taxi', 30, '', seed.snacks, '2026-11-02T09:00:00', {timeEntryId: work});
  await services.createExpense(seed.userId, 'Lunch', 12, '', seed.snacks, '2026-11-02T13:00:00');
  const {result} = await renderHookInApp(() => useMoneyDetail({of: 'thing', key: 'Taxi'}, '2026-11'));
  await waitFor(() => expect(result.current.shown?.detail.spent).toBe(30));
  expect(result.current.shown?.detail.during).toEqual([{title: 'Work', count: 1}]);
  expect(result.current.shown?.bars.map(({spent}) => spent)).toEqual([0, 0, 0, 0, 40, 30]);
  await act(async () => result.current.pick('2026-10'));
  expect(result.current.shown?.detail.spent).toBe(40);
});
