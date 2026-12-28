/** The to-do page's list (Spent, stage 4): what it reads, and that a write that fails is told. The rest is on the page. */
import {act, waitFor} from '@testing-library/react-native';
import {database} from '../../../../../src/data/database/database';
import {shiftIsoDay, todayIsoDay} from '../../../../../src/domain/dates';
import {DAY_MS} from '../../../../../src/domain/time';
import {createTask, setTaskDone} from '../../../../../src/data/services/taskService';
import {useTaskList} from '../../../../../src/features/time/hooks/useTaskList';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);

let seed: AccountsSeed;
beforeEach(async () => {
  resetDialogs();
  seed = await seedAccounts();
});
afterEach(() => jest.restoreAllMocks());

it('holds what is open and what was done in the last week, not what was done before', async () => {
  await createTask(seed.userId, {title: 'Open'});
  const lately = await createTask(seed.userId, {title: 'Lately'});
  const longAgo = await createTask(seed.userId, {title: 'Long ago'});
  await setTaskDone(lately, true, Date.now() - 3 * DAY_MS);
  await setTaskDone(longAgo, true, Date.now() - 9 * DAY_MS);
  const {result} = await renderHookInApp(() => useTaskList());
  await waitFor(() => expect(result.current.tasks?.map(task => task.title)).toEqual(['Open', 'Lately']));
});

it('says so when it cannot save, and keeps the words', async () => {
  await createTask(seed.userId, {title: 'Late', plannedDay: shiftIsoDay(todayIsoDay(), -1)});
  const {result} = await renderHookInApp(() => useTaskList());
  await waitFor(() => expect(result.current.tasks).toHaveLength(1));
  const failNext = () => jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
  failNext();
  let added = true;
  await act(async () => {
    added = await result.current.add('Bread', null);
  });
  expect(added).toBe(false);
  failNext();
  await act(() => result.current.moveToToday(result.current.tasks ?? []));
  failNext();
  await act(() => result.current.reorder(['x']));
  expect(dialogsSaid()).toEqual(Array.from({length: 3}, () => 'error: tasks.saveFailed'));
});
