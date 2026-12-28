/** What a page of the review reads (Spent, stage 4): never one month's figures under another's name. */
import {act} from '@testing-library/react-native';
import {useFreshRead} from '../../../../../src/features/review/hooks/useFreshRead';
import {createTimeGoal} from '../../../../../src/data/services/goalService';
import * as errorLog from '../../../../../src/platform/errorLog';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

beforeEach(() => jest.useFakeTimers({advanceTimers: true}));
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

/** A read whose answer the test gives. */
const waiting = () => {
  const answers: ((value: string) => void)[] = [];
  const load = jest.fn(() => new Promise<string>(resolve => answers.push(resolve)));
  return {load, answer: (index: number, value: string) => act(async () => answers[index]?.(value))};
};

it('is null until the first answer, and again when another thing is read', async () => {
  const [november, december] = [waiting(), waiting()];
  let load = november.load;
  const {result, rerender} = await renderHookInApp(() => useFreshRead(load, ['time_goals']));
  expect(result.current).toBeNull();
  await november.answer(0, 'November');
  expect(result.current).toBe('November');
  load = december.load;
  await rerender(undefined);
  expect(result.current).toBeNull();
  // The month one left answers late: it is not the one on the page.
  await november.answer(0, 'November again');
  expect(result.current).toBeNull();
  await december.answer(0, 'December');
  expect(result.current).toBe('December');
});

it('reads again after a write to its tables, and shows the old answer until the new one is there', async () => {
  const {userId} = await seedAccounts();
  const {load, answer} = waiting();
  const {result} = await renderHookInApp(() => useFreshRead(load, ['time_goals']));
  await answer(0, 'before');
  await act(async () => {
    await createTimeGoal(userId, {title: 'Study', categoryId: null, kind: 'atLeast', minutes: 60});
  });
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
  expect(result.current).toBe('before');
  await answer(1, 'after');
  expect(result.current).toBe('after');
});

it('a read that fails is noted, and the page stays without it', async () => {
  const noted = jest.spyOn(errorLog, 'appendErrorLog').mockImplementation(() => undefined);
  const load = async (): Promise<string> => {
    throw new Error('no such table');
  };
  const {result} = await renderHookInApp(() => useFreshRead(load, ['time_goals']));
  await settle();
  expect(noted).toHaveBeenCalledWith(expect.objectContaining({message: 'no such table'}), false);
  expect(result.current).toBeNull();
});
