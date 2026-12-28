/** What the review tells of a month (Spent, stage 4): read for its own days, also when it begins on the 10th. */
import {act} from '@testing-library/react-native';
import {useMonthFacts} from '../../../../../src/features/review/hooks/useMonthFacts';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {seedReviewMonths} from '../../../../harness/reviewSeed';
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
  jest.useFakeTimers({now: at('2026-12-15', '09:00'), advanceTimers: true});
  mockStartDay = 1;
  seed = await seedAccounts();
});
afterEach(() => jest.useRealTimers());

it('what stood out, and the figures beside the month before', async () => {
  await seedReviewMonths(seed);
  const {result} = await renderHookInApp(() => useMonthFacts('2026-11'));
  await settle();
  expect(result.current?.totals).toMatchObject({spent: 338, spentBefore: 322});
  expect(result.current?.findings.map(finding => finding.kind)).toEqual(
    expect.arrayContaining(['title', 'activity', 'habit']),
  );
});

it('a month from the 10th holds the first days of the next', async () => {
  mockStartDay = 10;
  const pay = (date: string) => createExpense(seed.userId, 'Lunch', 10, '', seed.snacks, date);
  await pay('2026-11-09T12:00:00');
  await pay('2026-11-10T12:00:00');
  await pay('2026-12-09T12:00:00');
  await pay('2026-12-10T12:00:00');
  const {result} = await renderHookInApp(() => useMonthFacts('2026-11'));
  await settle();
  expect(result.current).toMatchObject({findings: [], totals: {spent: 20}});
});
