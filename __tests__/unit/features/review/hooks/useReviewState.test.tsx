/** What was written about a month (Spent, stage 4), and the months already reviewed. */
import {act} from '@testing-library/react-native';
import {useReviewState} from '../../../../../src/features/review/hooks/useReviewState';
import {updateMonthReview} from '../../../../../src/data/services/goalService';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

beforeEach(() => jest.useFakeTimers({advanceTimers: true}));
afterEach(() => jest.useRealTimers());
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

it('has nothing for a month nobody wrote about, and lists the finished ones, the latest first', async () => {
  const {userId} = await seedAccounts();
  await updateMonthReview(userId, '2026-08', {finishedAt: 1});
  await updateMonthReview(userId, '2026-10', {finishedAt: 2});
  await updateMonthReview(userId, '2026-09', {wentWell: 'Only words'});
  const {result} = await renderHookInApp(() => useReviewState('2026-11'));
  await settle();
  expect(result.current).toEqual({review: null, finished: ['2026-10', '2026-08']});
  await act(async () => {
    await updateMonthReview(userId, '2026-11', {wentWell: 'Quiet evenings', finishedAt: 3});
  });
  await settle();
  expect(result.current).toMatchObject({
    review: {wentWell: 'Quiet evenings', finishedAt: 3},
    finished: ['2026-11', '2026-10', '2026-08'],
  });
});
