/**
 * Start, stop and tick off (Spent, stage 1), as the Today screen's buttons call them. What each says,
 * and its way back, is proved on the screen; here is what a screen cannot show: two taps at once, and
 * a write that fails.
 */
import {act} from '@testing-library/react-native';
import {useTimerActions} from '../../../../../src/features/time/hooks/useTimerActions';
import {createTask, deleteTask, getTaskById, getTasks} from '../../../../../src/data/services/taskService';
import {getEntriesIn, getRunningEntry, startTimer} from '../../../../../src/data/services/timeService';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {DAY_MS} from '../../../../../src/domain/time';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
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

it('a timer started after that one still replaces it', async () => {
  const result = await actions();
  await act(() => result.current.start({title: 'Walk'}));
  await act(() => result.current.start({title: 'Lunch', categoryId: seed.snacks}));
  expect(await entries()).toHaveLength(2);
  expect(await getRunningEntry(seed.userId)).toMatchObject({title: 'Lunch', categoryId: seed.snacks});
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
