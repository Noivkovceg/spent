/** When Today asks for the review (Spent, stage 4), also for months that begin on the 10th. */
import {act} from '@testing-library/react-native';
import {useReviewCard} from '../../../../../src/features/review/hooks/useReviewCard';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';
import {createExpense} from '../../../../harness/services';

let mockStartDay = 1;
jest.mock('../../../../../src/ui/hooks/useMonthStartDay', () => {
  const {periodFor} = jest.requireActual('../../../../../src/domain/period');
  const {useMemo} = jest.requireActual('react');
  return {
    useMonthStartDay: () => mockStartDay,
    useMonthPeriod: (key: string) => useMemo(() => periodFor(key, mockStartDay), [key]),
  };
});
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
/** Lets the reads and writes that wait finish. */
const settle = (ms = 100) => act(() => jest.advanceTimersByTimeAsync(ms));

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-12-01', '09:00'), advanceTimers: true});
  mockStartDay = 1;
  seed = await seedAccounts();
  for (let day = 10; day < 30; day++) {
    await createExpense(seed.userId, 'Lunch', 10, '', seed.snacks, `2026-11-${day}T12:00:00`);
  }
});
afterEach(() => jest.useRealTimers());

const on = async (day: string) => {
  jest.setSystemTime(at(day, '09:00'));
  const {result, unmount} = await renderHookInApp(useReviewCard);
  await settle();
  const {invitation, uninvited, daysLeft, previous} = result.current;
  expect(uninvited).toBe(invitation === null);
  await unmount();
  return {due: invitation?.month ?? null, goalsFor: invitation?.next.start ?? null, daysLeft, previous};
};

it('from the last two days of a month to the seventh of the next', async () => {
  expect(await on('2026-11-28')).toEqual({due: null, goalsFor: null, daysLeft: 3, previous: '2026-10'});
  expect(await on('2026-11-30')).toEqual({due: '2026-11', goalsFor: '2026-12-01', daysLeft: 1, previous: '2026-10'});
  expect(await on('2026-12-07')).toMatchObject({due: '2026-11', daysLeft: 25, previous: '2026-11'});
  expect(await on('2026-12-08')).toMatchObject({due: null});
});

it('goes by the user’s own months', async () => {
  mockStartDay = 10;
  expect(await on('2026-12-01')).toMatchObject({due: null, daysLeft: 9});
  expect(await on('2026-12-08')).toEqual({due: '2026-11', goalsFor: '2026-12-10', daysLeft: 2, previous: '2026-10'});
  expect(await on('2026-12-16')).toMatchObject({due: '2026-11', previous: '2026-11'});
  expect(await on('2026-12-17')).toMatchObject({due: null});
});
