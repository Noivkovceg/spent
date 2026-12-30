/**
 * Start, stop and tick off (Spent, stage 1), as the Today screen's buttons call them. What each says,
 * and its way back, is proved on the screen; here is what a screen cannot show: two taps at once, and
 * a write that fails.
 */
import {act, screen} from '@testing-library/react-native';
import {useTimerActions} from '../../../../../src/features/time/hooks/useTimerActions';
import {createTask, deleteTask, getTaskById, getTasks} from '../../../../../src/data/services/taskService';
import {getEntriesIn, getRunningEntries, startTimer, stopTimer} from '../../../../../src/data/services/timeService';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {DAY_MS, HOUR_MS, MINUTE_MS} from '../../../../../src/domain/time';
import {answerNextDialog, dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);

let seed: AccountsSeed;
beforeEach(async () => {
  resetDialogs();
  jest.mocked(navigate).mockClear();
  seed = await seedAccounts();
});

const actions = async () => (await renderHookInApp(() => useTimerActions())).result;
const entries = () => getEntriesIn(seed.userId, {start: Date.now() - DAY_MS, end: Date.now() + DAY_MS});

it('two quick taps on Start make one timer', async () => {
  const result = await actions();
  await act(async () => {
    await Promise.all([result.current.start(), result.current.start()]);
  });
  expect(await entries()).toEqual([expect.objectContaining({title: '', endAt: null})]);
});

it('a timer started after that one runs beside it', async () => {
  const result = await actions();
  await act(() => result.current.start({title: 'Walk'}));
  await act(() => result.current.start({title: 'Lunch', categoryId: seed.snacks}));
  expect((await getRunningEntries(seed.userId)).map(({title}) => title)).toEqual(['Lunch', 'Walk']);
});

it('Stop can name the one it means', async () => {
  const work = await startTimer(seed.userId, {title: 'Work'}, {startAt: Date.now() - MINUTE_MS});
  await startTimer(seed.userId, {title: 'Call'});
  const result = await actions();
  await act(() => result.current.stop(work));
  expect((await getRunningEntries(seed.userId)).map(({title}) => title)).toEqual(['Call']);
});

describe('going on with something stopped', () => {
  const stopped = async (minutesAgo: number) => {
    const id = await startTimer(seed.userId, {title: 'Walk'}, {startAt: Date.now() - HOUR_MS});
    return (await stopTimer(seed.userId, Date.now() - minutesAgo * MINUTE_MS, id))!;
  };

  it('a slip is taken back with nothing asked', async () => {
    const walk = await stopped(1);
    const result = await actions();
    await act(() => result.current.goOn(walk));
    expect(dialogsSaid()).toEqual([]);
    expect(await entries()).toEqual([{...walk, endAt: null}]);
  });

  it('what else runs is not told again: nothing new begins', async () => {
    const walk = await stopped(1);
    await startTimer(seed.userId, {title: 'Call'});
    const result = await actions();
    await act(() => result.current.goOn(walk));
    expect(await getRunningEntries(seed.userId)).toHaveLength(2);
    expect(screen.queryByText(/goesOnToo/)).toBeNull();
  });

  it.each([
    ['yes, it went on', true, 1],
    ['no, it goes on from now', false, 2],
  ])('later it asks: %s', async (_words, answer, count) => {
    const walk = await stopped(20);
    const result = await actions();
    answerNextDialog(answer);
    await act(() => result.current.goOn(walk));
    expect(dialogsSaid()).toEqual(['info: time.goOnAsk']);
    expect(await entries()).toHaveLength(count);
    expect(await getRunningEntries(seed.userId)).toHaveLength(1);
  });

  it('neither answer leaves it stopped; one that runs is let be', async () => {
    const walk = await stopped(20);
    const result = await actions();
    answerNextDialog('dismissed');
    await act(() => result.current.goOn(walk));
    await act(() => result.current.goOn({...walk, endAt: null}));
    expect(await entries()).toEqual([walk]);
  });
});

it('two quick taps on Stop ask once what it was; with nothing running Stop does nothing', async () => {
  const id = await startTimer(seed.userId);
  const result = await actions();
  await act(async () => {
    await Promise.all([result.current.stop(), result.current.stop()]);
  });
  expect(jest.mocked(navigate).mock.calls).toEqual([['TimeEntryScreen', {entryId: id, finish: true}]]);
  await act(() => result.current.stop());
  expect(navigate).toHaveBeenCalledTimes(1);
});

it('a start and a tick that cannot be saved are told', async () => {
  const taskId = await createTask(seed.userId, {title: 'Report'});
  const [task] = await getTasks(seed.userId, 0);
  await deleteTask(taskId);
  const result = await actions();
  await act(() => result.current.start({taskId}));
  await act(() => result.current.tick(task!));
  expect(dialogsSaid()).toEqual(['error: time.saveFailed', 'error: time.saveFailed']);
  expect(await entries()).toEqual([]);
  expect(await getTaskById(taskId)).toBeNull();
});
