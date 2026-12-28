/** The steps of a task (Spent, stage 4): written at once for a saved task, kept by the form for a new one. */
import {act, waitFor} from '@testing-library/react-native';
import {database} from '../../../../../src/data/database/database';
import {createTask, getSteps} from '../../../../../src/data/services/taskService';
import {useTaskSteps} from '../../../../../src/features/time/hooks/useTaskSteps';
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

const open = async (taskId?: string) => {
  const {result} = await renderHookInApp(() => useTaskSteps(taskId));
  const add = async (title: string) => {
    await act(async () => result.current.setPending(title));
    await act(() => result.current.add());
  };
  const titles = () => result.current.steps.map(step => step.title);
  const step = (title: string) => {
    const found = result.current.steps.find(one => one.title === title);
    if (!found) {
      throw new Error(`no step ${title}`);
    }
    return found;
  };
  return {result, add, titles, step};
};
const written = async (taskId: string) =>
  (await getSteps(taskId)).map(({title, doneAt}) => `${title}${doneAt === null ? '' : ' done'}`);

it('a new task keeps its steps until it is saved, two of one name as well', async () => {
  const {result, add, titles, step} = await open();
  await add('Bags');
  await add('  ');
  await add('Bags');
  await add('Tickets');
  await act(() => result.current.toggle(step('Tickets')));
  await act(() => result.current.rename(step('Tickets'), ' Two tickets '));
  await act(async () => result.current.setPending('Passport'));
  expect(titles()).toEqual(['Bags', 'Bags', 'Two tickets']);
  const taskId = await createTask(seed.userId, {title: 'Trip'});
  await act(() => result.current.saveFor(taskId));
  const all = ['Bags', 'Bags', 'Two tickets done', 'Passport'];
  expect(await written(taskId)).toEqual(all);
  // A second save, after something later in the first one failed, writes none of them again.
  await act(() => result.current.saveFor(taskId));
  expect(await written(taskId)).toEqual(all);
});

it('a saved task writes each change at once', async () => {
  const taskId = await createTask(seed.userId, {title: 'Trip'});
  await createTask(seed.userId, {title: 'Bags', parentId: taskId});
  const {result, add, titles, step} = await open(taskId);
  await waitFor(() => expect(titles()).toEqual(['Bags']));
  await add('Tickets');
  await waitFor(async () => expect(await written(taskId)).toEqual(['Bags', 'Tickets']));
  await waitFor(() => expect(step('Tickets').id).not.toMatch(/^new/));
  await act(() => result.current.toggle(step('Bags')));
  await waitFor(async () => expect(await written(taskId)).toEqual(['Bags done', 'Tickets']));
  await act(() => result.current.rename(step('Tickets'), '   '));
  await act(() => result.current.remove(step('Tickets')));
  await waitFor(async () => expect(await written(taskId)).toEqual(['Bags done']));
  // Save finds nothing left to write but what is still being typed.
  await act(async () => result.current.setPending('Passport'));
  await act(() => result.current.saveFor(taskId));
  await act(() => result.current.saveFor(taskId));
  expect(await written(taskId)).toEqual(['Bags done', 'Passport']);
});

it('a change that cannot be written is told and taken back', async () => {
  const taskId = await createTask(seed.userId, {title: 'Trip'});
  await createTask(seed.userId, {title: 'Bags', parentId: taskId});
  const {result, titles, step} = await open(taskId);
  await waitFor(() => expect(titles()).toEqual(['Bags']));
  jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
  await act(() => result.current.remove(step('Bags')));
  expect(dialogsSaid()).toEqual(['error: tasks.saveFailed']);
  await waitFor(() => expect(titles()).toEqual(['Bags']));
});
