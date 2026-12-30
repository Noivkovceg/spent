/**
 * A task held down: what the menu offers at that moment, and what each does.
 */
import {act, fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {database} from '../../../../../src/data/database/database';
import {createTask, getTaskById, getTasks, setTaskDone} from '../../../../../src/data/services/taskService';
import {shiftIsoDay, todayIsoDay} from '../../../../../src/domain/dates';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {useTaskMenu} from '../../../../../src/features/time/hooks/useTaskMenu';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

interface Menu {
  title: string;
  onEdit: () => void;
  onDelete: () => void;
  extraActions: Array<{name: string; label: string; onPress: () => void}>;
}
let seed: AccountsSeed;
let sheet: jest.SpiedFunction<typeof SheetManager.show>;
beforeEach(async () => {
  jest.useFakeTimers({advanceTimers: true});
  resetDialogs();
  jest.mocked(navigate).mockClear();
  sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined);
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const menu = () => sheet.mock.calls.at(-1)![1]!.payload as Menu; // the sheet's own payload
const offered = () => menu().extraActions.map(({name}) => name);
const choose = async (name: string) => {
  await act(async () =>
    menu()
      .extraActions.find(action => action.name === name)!
      .onPress(),
  );
  await settle();
};
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));
const stripGone = () => act(() => jest.advanceTimersByTimeAsync(25_000));
const undo = async () => {
  await fireEvent.press(screen.getByRole('button', {name: 'common.undo'}));
  await settle();
};

const handlers = {onTick: jest.fn(), onStart: jest.fn(), onStop: jest.fn()};
const hold = async (id: string, runningEntryId?: string) => {
  const {result} = await renderHookInApp(() => useTaskMenu(handlers));
  const task = (await getTasks(seed.userId, 0)).find(one => one.id === id)!;
  await act(async () => result.current(task, runningEntryId));
  return task;
};
beforeEach(() => jest.clearAllMocks());

it('open: it can be ticked off, timed, moved, starred, changed and deleted', async () => {
  const id = await createTask(seed.userId, {title: 'Report'});
  const task = await hold(id);
  expect(offered()).toEqual(['tick', 'timer', 'today', 'tomorrow', 'star']);
  menu().onEdit();
  expect(navigate).toHaveBeenCalledWith('TaskScreen', {taskId: id});
  await choose('tick');
  expect(handlers.onTick).toHaveBeenCalledWith(task);
  await choose('timer');
  expect(handlers.onStart).toHaveBeenCalledWith(task);
  await choose('today');
  expect((await getTaskById(id))?.plannedDay).toBe(todayIsoDay());
  await choose('tomorrow');
  expect((await getTaskById(id))?.plannedDay).toBe(shiftIsoDay(todayIsoDay(), 1));
  await choose('star');
  expect((await getTaskById(id))?.starred).toBe(true);
});

it('is not moved to the day it is on; the timer that runs on it is stopped', async () => {
  const id = await createTask(seed.userId, {title: 'Report', plannedDay: todayIsoDay()});
  await hold(id, 'e7');
  expect(offered()).toEqual(['tick', 'timer', 'tomorrow', 'star']);
  await choose('timer');
  expect(handlers.onStop).toHaveBeenCalledWith('e7');
  await hold(await createTask(seed.userId, {title: 'Next', plannedDay: shiftIsoDay(todayIsoDay(), 1)}));
  expect(offered()).toEqual(['tick', 'timer', 'today', 'star']);
});

it('done: it can be opened again, and nothing else is of use', async () => {
  const id = await createTask(seed.userId, {title: 'Report'});
  await setTaskDone(id, true);
  await hold(id);
  expect(offered()).toEqual(['tick']);
});

it('a move or a star that cannot be saved is told', async () => {
  await hold(await createTask(seed.userId, {title: 'Report'}));
  for (const name of ['today', 'star']) {
    jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
    await choose(name);
  }
  expect(dialogsSaid()).toEqual(['error: tasks.saveFailed', 'error: tasks.saveFailed']);
});

it('a delete can be undone until the strip is gone', async () => {
  const id = await createTask(seed.userId, {title: 'Report'});
  await hold(id);
  await act(async () => menu().onDelete());
  await undo();
  await stripGone();
  expect(await getTaskById(id)).not.toBeNull();
  await act(async () => menu().onDelete());
  await stripGone();
  expect(await getTaskById(id)).toBeNull();
});
