/**
 * The form of a task (Spent, stage 1): one task per Save, and a save that fails keeps the form. What the
 * page shows of it is in TaskScreen's own tests.
 */
import {act} from '@testing-library/react-native';
import {database} from '../../../../../src/data/database/database';
import {useTaskForm} from '../../../../../src/features/time/hooks/useTaskForm';
import {createTask, deleteTask, getTaskById, getTasks} from '../../../../../src/data/services/taskService';
import {goBack} from '../../../../../src/platform/navigationUtils';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);

let seed: AccountsSeed;
beforeEach(async () => {
  resetDialogs();
  jest.mocked(goBack).mockClear();
  seed = await seedAccounts();
});

it('two quick taps on Add make one task; with no name there is none', async () => {
  const {result} = await renderHookInApp(() => useTaskForm(null));
  await act(async () => result.current.setTitle('   '));
  await act(() => result.current.save());
  expect(goBack).not.toHaveBeenCalled();
  await act(async () => result.current.setTitle('Laundry'));
  await act(async () => {
    await Promise.all([result.current.save(), result.current.save()]);
  });
  expect((await getTasks(seed.userId, 0)).map(task => task.title)).toEqual(['Laundry']);
  expect(goBack).toHaveBeenCalledTimes(1);
});

it('a save that fails is told and keeps the form, and a second try makes the one task', async () => {
  const {result} = await renderHookInApp(() => useTaskForm(null));
  await act(async () => result.current.setTitle('Laundry'));
  jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
  await act(() => result.current.save());
  expect(dialogsSaid()).toEqual(['error: tasks.saveFailed']);
  expect(goBack).not.toHaveBeenCalled();
  await act(() => result.current.save());
  expect(goBack).toHaveBeenCalledTimes(1);
  expect(await getTasks(seed.userId, 0)).toHaveLength(1);
});

it('saving one deleted meanwhile says it is gone and closes the form', async () => {
  const id = await createTask(seed.userId, {title: 'Report'});
  const task = await getTaskById(id);
  const {result} = await renderHookInApp(() => useTaskForm(task));
  await deleteTask(id);
  await act(() => result.current.save());
  expect(dialogsSaid()).toEqual(['error: common.recordMissing']);
  expect(goBack).toHaveBeenCalledTimes(1);
});
