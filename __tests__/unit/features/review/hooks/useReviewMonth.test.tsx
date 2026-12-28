/** Which month the review is of (Spent, stage 4), and how far one can step. */
import {act} from '@testing-library/react-native';
import {useLatestReview, useReviewMonth} from '../../../../../src/features/review/hooks/useReviewMonth';
import {renderHookInApp} from '../../../../harness/render';

beforeEach(() => jest.useFakeTimers({advanceTimers: true}));
afterEach(() => jest.useRealTimers());
const on = (day: string) => jest.setSystemTime(new Date(`${day}T09:00:00`));
const open = async (asked?: string) => (await renderHookInApp(() => useReviewMonth(asked))).result;

it('opens with the last month that is over, also over New Year', async () => {
  on('2027-01-05');
  const result = await open();
  expect(result.current).toMatchObject({
    month: '2026-12',
    nextMonth: '2027-01',
    canGoForward: false,
    canPlan: true,
    back: 1,
  });
  expect(result.current.before.start).toBe('2026-11-01');
  await act(async () => result.current.shift(-1));
  // December is over: a goal for it would change nothing.
  expect(result.current).toMatchObject({month: '2026-11', canGoForward: true, canPlan: false, back: 2});
  await act(async () => result.current.open('2026-12'));
  expect(result.current).toMatchObject({month: '2026-12', canPlan: true});
});

it('the month that runs can be looked back on in its last two days, not before', async () => {
  on('2026-11-28');
  expect((await open('2026-10')).current.canGoForward).toBe(false);
  expect((await renderHookInApp(useLatestReview)).result.current).toBe('2026-10');
  on('2026-11-29');
  expect((await open('2026-10')).current.canGoForward).toBe(true);
  expect((await renderHookInApp(useLatestReview)).result.current).toBe('2026-11');
  expect((await open('2026-11')).current).toMatchObject({canGoForward: false, back: 0, canPlan: true});
});
