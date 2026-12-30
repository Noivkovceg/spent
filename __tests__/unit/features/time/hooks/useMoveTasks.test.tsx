/** Tasks moved to today or tomorrow in one press, each of which can have its old day back. */
import {act, fireEvent, screen} from '@testing-library/react-native';
import {database} from '../../../../../src/data/database/database';
import {createTask, getTasks} from '../../../../../src/data/services/taskService';
import {shiftIsoDay, todayIsoDay} from '../../../../../src/domain/dates';
import {useMoveTasks} from '../../../../../src/features/time/hooks/useMoveTasks';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {renderHookInApp} from '../../../../harness/render';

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

const settle = () => act(() => jest.advanceTimersByTimeAsync(100));
const days = async () =>
  Object.fromEntries((await getTasks(userId, 0)).map(({title, plannedDay}) => [title, plannedDay]));
const yesterday = () => shiftIsoDay(todayIsoDay(), -1);

it('moves them all, and Undo gives each the day it had', async () => {
  await createTask(userId, {title: 'Late', plannedDay: yesterday()});
  await createTask(userId, {title: 'Some day'});
  const {result} = await renderHookInApp(() => useMoveTasks());
  const tasks = await getTasks(userId, 0);
  await act(async () => result.current.moveToToday(tasks));
  expect(await days()).toEqual({Late: todayIsoDay(), 'Some day': todayIsoDay()});
  await act(async () => result.current.moveToTomorrow(await getTasks(userId, 0)));
  expect(await days()).toEqual({Late: shiftIsoDay(todayIsoDay(), 1), 'Some day': shiftIsoDay(todayIsoDay(), 1)});
  await act(async () => result.current.moveToToday(tasks));
  await fireEvent.press(screen.getByRole('button', {name: 'tasks.undoMove'}));
  await settle();
  expect(await days()).toEqual({Late: yesterday(), 'Some day': null});
});

it('one that cannot be saved is told, and no way back is offered', async () => {
  await createTask(userId, {title: 'Late', plannedDay: yesterday()});
  const {result} = await renderHookInApp(() => useMoveTasks());
  const tasks = await getTasks(userId, 0);
  jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
  await act(async () => result.current.moveToToday(tasks));
  expect(dialogsSaid()).toEqual(['error: tasks.saveFailed']);
  expect(screen.queryByRole('button', {name: 'tasks.undoMove'})).toBeNull();
  expect(await days()).toEqual({Late: yesterday()});
});
