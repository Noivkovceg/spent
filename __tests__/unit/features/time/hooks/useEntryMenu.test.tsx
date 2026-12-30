/**
 * A stretch of time held down: what the menu offers at that moment, and what each does.
 */
import {act, fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {database} from '../../../../../src/data/database/database';
import {
  createTimeEntry,
  getEntriesIn,
  getTimeEntryById,
  startTimer,
} from '../../../../../src/data/services/timeService';
import {getRunningEntry} from '../../../../harness/runningEntry';
import {DAY_MS, HOUR_MS} from '../../../../../src/domain/time';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {useEntryMenu} from '../../../../../src/features/time/hooks/useEntryMenu';
import {useTimerActions} from '../../../../../src/features/time/hooks/useTimerActions';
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

const hold = async (id: string) => {
  const {result} = await renderHookInApp(() => useEntryMenu(useTimerActions()));
  const entry = (await getTimeEntryById(id))!;
  await act(async () => result.current(entry));
  return entry;
};
const did = (title: string, ago: number) =>
  createTimeEntry(seed.userId, {title, startAt: Date.now() - ago, endAt: Date.now() - ago + 60_000});

it('one of today goes on; one of last week is started anew, if it has a name', async () => {
  await hold(await did('Walk', 61_000));
  expect(menu().title).toBe('Walk');
  expect(menu().extraActions).toMatchObject([{name: 'timer', label: 'time.goOn'}]);
  await choose('timer');
  expect(await getRunningEntry(seed.userId)).toMatchObject({title: 'Walk'});

  const old = await did('Swim', 7 * DAY_MS);
  await hold(old);
  expect(menu().extraActions).toMatchObject([{name: 'timer', label: 'time.startAgain'}]);
  await choose('timer');
  expect(await getRunningEntry(seed.userId)).toMatchObject({title: 'Swim'});
  expect((await getTimeEntryById(old))?.endAt).not.toBeNull();

  await hold(await did('', 7 * DAY_MS));
  expect(menu()).toMatchObject({title: 'time.noName', extraActions: []});
  menu().onEdit();
  expect(navigate).toHaveBeenCalledWith('TimeEntryScreen', {entryId: expect.any(String)});
});

it('one that runs is stopped', async () => {
  await hold(await startTimer(seed.userId, {title: 'Walk'}));
  expect(menu().extraActions).toMatchObject([{name: 'timer', label: 'time.stop'}]);
  await choose('timer');
  expect(await getRunningEntry(seed.userId)).toBeNull();
});

it('one that runs is stopped when it is deleted, and runs on when that is undone', async () => {
  const id = await startTimer(seed.userId, {title: 'Walk'}, {startAt: Date.now() - HOUR_MS});
  const {startAt} = await hold(id);
  await act(async () => menu().onDelete());
  await settle();
  expect(await getRunningEntry(seed.userId)).toBeNull();
  await undo();
  await stripGone();
  expect(await getRunningEntry(seed.userId)).toMatchObject({id, startAt});
  await act(async () => menu().onDelete());
  await stripGone();
  expect(await getEntriesIn(seed.userId, {start: 0, end: Date.now()})).toEqual([]);
});

it('one that cannot be stopped is not deleted, and that is told', async () => {
  const id = await startTimer(seed.userId, {title: 'Walk'});
  await hold(id);
  jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
  await act(async () => menu().onDelete());
  await stripGone();
  expect(dialogsSaid()).toEqual(['error: time.saveFailed']);
  expect(await getRunningEntry(seed.userId)).toMatchObject({id});
});
