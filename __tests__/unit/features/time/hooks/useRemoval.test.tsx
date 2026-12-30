/** A delete, from a row or from a page: what is gone at once, and what only when the strip is. */
import {act, screen} from '@testing-library/react-native';
import {database} from '../../../../../src/data/database/database';
import {createTask, getTaskById} from '../../../../../src/data/services/taskService';
import {createTimeEntry, getTimeEntryById, startTimer} from '../../../../../src/data/services/timeService';
import {HOUR_MS} from '../../../../../src/domain/time';
import {useRemoval} from '../../../../../src/features/time/hooks/useRemoval';
import {useUndo} from '../../../../../src/ui/context/UndoContext';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {renderHookInApp} from '../../../../harness/render';
import {getRunningEntry} from '../../../../harness/runningEntry';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);
let userId: string;
beforeEach(async () => {
  jest.useFakeTimers({advanceTimers: true});
  resetDialogs();
  userId = (await seedAccounts()).userId;
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const stripGone = () => act(() => jest.advanceTimersByTimeAsync(25_000));
const setUp = async () => (await renderHookInApp(() => ({removal: useRemoval(), hidden: useUndo().hidden}))).result;

it('a task is out of the lists at once, and out of the database when the strip is gone', async () => {
  const id = await createTask(userId, {title: 'Report'});
  const result = await setUp();
  await act(async () => result.current.removal.removeTask({id, title: 'Report'}));
  expect(result.current.hidden.has(id)).toBe(true);
  expect(await getTaskById(id)).not.toBeNull();
  await stripGone();
  expect(await getTaskById(id)).toBeNull();
  expect(result.current.hidden.has(id)).toBe(false);
});

it('a finished stretch of time likewise; one that runs is stopped first', async () => {
  const done = await createTimeEntry(userId, {startAt: Date.now() - HOUR_MS, endAt: Date.now(), title: 'Walk'});
  const runs = await startTimer(userId, {title: 'Swim'});
  const result = await setUp();
  const remove = async (id: string) => {
    const entry = (await getTimeEntryById(id))!;
    let answer;
    await act(async () => {
      answer = await result.current.removal.removeEntry(entry);
    });
    return answer;
  };
  expect(await remove(done)).toBe(true);
  expect(await getRunningEntry(userId)).toMatchObject({id: runs});
  expect(await remove(runs)).toBe(true);
  expect(await getRunningEntry(userId)).toBeNull();
  await stripGone();
  expect([await getTimeEntryById(done), await getTimeEntryById(runs)]).toEqual([null, null]);
});

it('one that cannot be stopped answers false, so its page stays open', async () => {
  const entry = (await getTimeEntryById(await startTimer(userId, {title: 'Swim'})))!;
  const result = await setUp();
  jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
  await act(async () => expect(await result.current.removal.removeEntry(entry)).toBe(false));
  expect(dialogsSaid()).toEqual(['error: time.saveFailed']);
  expect(screen.queryByRole('button', {name: 'common.undo'})).toBeNull();
});
