/** The time, phone and habits of the months Trends shows. Real LokiJS database. */
import {act, waitFor} from '@testing-library/react-native';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {useLifeTrends} from '../../../../../src/features/review/hooks/useLifeTrends';
import type {LifeTrendsPart} from '../../../../../src/ui/lifeTrends';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const MONTHS: LifeTrendsPart['months'] = [
  {key: '2026-10', period: {start: '2026-10-01', next: '2026-11-01'}, label: 'Oct', name: 'October 2026'},
  {key: '2026-11', period: {start: '2026-11-01', next: '2026-12-01'}, label: 'Nov', name: 'November 2026 so far'},
];
let userId: string;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-06', '12:00'), advanceTimers: true});
  userId = (await seedAccounts()).userId;
});
afterEach(() => jest.useRealTimers());

it('has a figure for every month, and follows a new entry', async () => {
  await createTimeEntry(userId, {title: 'Work', startAt: at('2026-10-05', '09:00'), endAt: at('2026-10-05', '11:00')});
  const {result} = await renderHookInApp(() => useLifeTrends(MONTHS));
  await waitFor(() => expect(result.current?.figures.map(({ms}) => ms / 3_600_000)).toEqual([2, 0]));
  expect(result.current?.together).toEqual([]);
  await act(() =>
    createTimeEntry(userId, {title: 'Work', startAt: at('2026-11-02', '09:00'), endAt: at('2026-11-02', '10:00')}),
  );
  await waitFor(() => expect(result.current?.figures.map(({ms}) => ms / 3_600_000)).toEqual([2, 1]));
});

it('reads nothing for no months', async () => {
  const {result} = await renderHookInApp(() => useLifeTrends([]));
  await act(async () => undefined);
  expect(result.current).toBeNull();
});
