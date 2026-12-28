/** The user's own words about a month (Spent, stage 4): written by themselves, once per pause in typing. */
import {act} from '@testing-library/react-native';
import {useReviewWords} from '../../../../../src/features/review/hooks/useReviewWords';
import * as goalService from '../../../../../src/data/services/goalService';
import {resetDialogs, dialogsSaid} from '../../../../harness/mocks/dialogs';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('../../../../../src/pro/producers', () => ({rerunProducers: jest.fn(async () => undefined)}));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);

let userId: string;
let write: jest.SpyInstance;
beforeEach(async () => {
  jest.useFakeTimers({advanceTimers: true});
  resetDialogs();
  ({userId} = await seedAccounts());
  write = jest.spyOn(goalService, 'updateMonthReview');
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const settle = (ms = 100) => act(() => jest.advanceTimersByTimeAsync(ms));
const open = () => renderHookInApp(() => useReviewWords('2026-11', {wentWell: 'Old', toChange: ''}));
const kept = () => goalService.getMonthReview(userId, '2026-11');

it('letter after letter is one write, when typing pauses', async () => {
  const {result} = await open();
  expect(result.current.words).toEqual({wentWell: 'Old', toChange: ''});
  for (const wentWell of ['Q', 'Qu', 'Quiet']) {
    await act(async () => result.current.change({wentWell}));
    await settle(300);
  }
  await act(async () => result.current.change({toChange: 'Bus'}));
  expect(write).not.toHaveBeenCalled();
  await settle(1000);
  expect(write).toHaveBeenCalledTimes(1);
  expect(await kept()).toMatchObject({wentWell: 'Quiet', toChange: 'Bus'});
});

it('leaving writes what waits, and nothing when nothing does', async () => {
  const {result, unmount} = await open();
  await act(async () => result.current.change({wentWell: 'Quiet'}));
  await unmount();
  await settle();
  expect(await kept()).toMatchObject({wentWell: 'Quiet'});
  write.mockClear();
  const again = await open();
  await again.unmount();
  expect(write).not.toHaveBeenCalled();
});

it('finishing takes the last words along; one that fails says so and keeps them for the next try', async () => {
  const {result} = await open();
  await act(async () => result.current.change({wentWell: 'Quiet'}));
  write.mockRejectedValueOnce(new Error('disk full'));
  let done: boolean | undefined;
  await act(async () => {
    done = await result.current.finish();
  });
  expect(done).toBe(false);
  expect(dialogsSaid()).toHaveLength(1);
  await act(async () => {
    done = await result.current.finish();
  });
  expect(done).toBe(true);
  expect(await kept()).toMatchObject({wentWell: 'Quiet', finishedAt: expect.any(Number)});
});
