/**
 * The first tab (Spent, stage 1): start and stop, the tasks, where the day's time went and what it
 * cost, and the days before. Real LokiJS database, the app's own English, noon on 6 Nov 2026.
 */
import React from 'react';
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react-native';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {SheetManager} from 'react-native-actions-sheet';
import {fireGestureHandler, getByGestureTestId} from 'react-native-gesture-handler/jest-utils';
import en from '../../../../../src/i18n/locales/en.json';
import {TodayScreen} from '../../../../../src/features/time/screens/TodayScreen';
import {createTask, getTaskById} from '../../../../../src/data/services/taskService';
import {
  createTimeEntry,
  getRunningEntries,
  getTimeEntryById,
  startTimer,
  stopTimer,
} from '../../../../../src/data/services/timeService';
import {getRunningEntry} from '../../../../harness/runningEntry';
import {formatDate} from '../../../../../src/domain/dates';
import {backupReminderEnoughPreference} from '../../../../../src/platform/backupReminder';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {StorageService} from '../../../../../src/platform/storage';
import {resetEntitlement, setEntitlement} from '../../../../harness/mocks/entitlement';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import * as services from '../../../../harness/services';
import {renderInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/pro/entitlementStore', () =>
  require('../../../../harness/mocks/entitlement').entitlementStoreMock(),
);
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

const english = (namespace: 'time' | 'tasks' | 'common') =>
  Object.fromEntries(Object.entries(en[namespace]).map(([key, text]) => [`${namespace}.${key}`, String(text)]));

const TODAY = '2026-11-06';
const YESTERDAY = '2026-11-05';
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at(TODAY, '12:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations({...english('time'), ...english('tasks'), ...english('common')});
  jest.mocked(navigate).mockClear();
  seed = await seedAccounts();
});
afterEach(() => {
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const did = (title: string, from: string, to: string, day = TODAY, categoryId: string | null = null) =>
  createTimeEntry(seed.userId, {title, categoryId, startAt: at(day, from), endAt: at(day, to)});
/** The other features' parts of the page, tested with their own features. */
const Part = () => null;
/** Shows the screen once the day is read: its heading and the hero are there from the first frame. */
const show = async (first: string | RegExp) => {
  await renderInApp(<TodayScreen parts={{blocks: Part, diary: Part, habits: Part, review: Part}} />);
  await screen.findAllByText(first);
};
const press = (name: string) => fireEvent.press(screen.getByRole('button', {name}));
const shownDay = () => screen.getByTestId('day-title').props['accessibilityLabel'] as string; // the title is plain words

describe('the timer', () => {
  it('Start runs one with no name yet; Stop ends it and asks what it was', async () => {
    await show('Press Start. You can name it when you finish.');
    await press('Start timer');
    expect(await screen.findByText('Running since 12:00')).toBeTruthy();
    const running = await getRunningEntry(seed.userId);
    expect(running).toMatchObject({title: '', taskId: null});
    // Stop takes Start's place: the second tap of a double tap must not end what the first began.
    await press('Stop');
    expect(await getRunningEntry(seed.userId)).not.toBeNull();
    jest.setSystemTime(at(TODAY, '12:20'));
    await press('Stop');
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('TimeEntryScreen', {entryId: running?.id, finish: true}));
    expect(await getRunningEntry(seed.userId)).toBeNull();
  });

  it('Stop on a named one says so and offers Undo, which runs it on from its own start', async () => {
    const id = await startTimer(seed.userId, {title: 'Walk'}, {startAt: at(TODAY, '11:30')});
    await show('Running since 11:30');
    await press('Stop');
    expect(await screen.findByText('Stopped: Walk, 30 min')).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
    expect(await getRunningEntry(seed.userId)).toBeNull();
    await press('Undo and keep it running');
    expect(await screen.findByText('Running since 11:30')).toBeTruthy();
    expect(await getRunningEntry(seed.userId)).toMatchObject({id, startAt: at(TODAY, '11:30')});
  });

  it('what was done lately starts again with one tap, under the same words and category', async () => {
    await did('Walk', '09:00', '09:20', TODAY, seed.snacks);
    await show('Start again');
    await press('Walk');
    expect(await screen.findByText('Running since 12:00')).toBeTruthy();
    expect(await getRunningEntry(seed.userId)).toMatchObject({title: 'Walk', categoryId: seed.snacks});
    // The thing going on is not offered to start again.
    expect(screen.queryByText('Start again')).toBeNull();
    // Nor is it once something else goes on beside it.
    jest.setSystemTime(at(TODAY, '12:05'));
    await press('Start another timer');
    expect(await screen.findByText('2 timers running')).toBeTruthy();
    expect(screen.queryByText('Start again')).toBeNull();
    // That is what was asked for: nobody has to be told that the first goes on.
    expect(screen.queryByText('Walk goes on too')).toBeNull();
  });

  it('something started beside another runs with it in the card, each with its own Stop', async () => {
    await did('Tea', '09:00', '09:20');
    const work = await startTimer(seed.userId, {title: 'Work'}, {startAt: at(TODAY, '11:00')});
    await show('Start again');
    await press('Tea');
    expect(await screen.findByText('2 timers running')).toBeTruthy();
    // Both are seen there: that one goes on is not said as well.
    expect(screen.queryByText('Work goes on too')).toBeNull();
    await fireEvent.press(within(screen.getByTestId('timer-hero')).getByRole('button', {name: 'Stop Work'}));
    await waitFor(() => expect(screen.queryByText('2 timers running')).toBeNull());
    expect((await getRunningEntries(seed.userId)).map(({title}) => title)).toEqual(['Tea']);
    expect((await getTimeEntryById(work))?.endAt).not.toBeNull();
  });

  it('one stopped by mistake goes on, from the card or from its row in the list', async () => {
    const id = await startTimer(seed.userId, {title: 'Walk'}, {startAt: at(TODAY, '11:00')});
    await stopTimer(seed.userId, at(TODAY, '11:59'));
    await show('Walk, stopped at 11:59');
    await fireEvent.press(within(screen.getByTestId('timer-hero')).getByRole('button', {name: 'Continue Walk'}));
    expect(await screen.findByText('Running since 11:00')).toBeTruthy();
    expect(await getRunningEntry(seed.userId)).toMatchObject({id, startAt: at(TODAY, '11:00')});
  });

  it('after a while only the user knows whether it went on', async () => {
    const id = await did('Walk', '10:00', '11:00');
    await show('Walk');
    const again = () =>
      fireEvent(screen.getByTestId(`entry-${id}`), 'accessibilityAction', {nativeEvent: {actionName: 'timer'}});
    await again();
    expect(await screen.findByText('It stopped at 11:00, 1 h ago. Did it go on all that time?')).toBeTruthy();
    await press('No, start from now');
    expect(await screen.findByText('Running since 12:00')).toBeTruthy();
    expect((await getTimeEntryById(id))?.endAt).toBe(at(TODAY, '11:00'));
  });
});

describe('the tasks', () => {
  it("lists what is late, today's and any day's; later days wait folded", async () => {
    await createTask(seed.userId, {title: 'Any day'});
    await createTask(seed.userId, {title: 'Due today', plannedDay: TODAY});
    await createTask(seed.userId, {title: 'Late', plannedDay: '2026-11-04'});
    await createTask(seed.userId, {title: 'Next week', plannedDay: '2026-11-12'});
    await show('Late');
    const names = screen.getAllByText(/^(Any day|Due today|Late|Next week)$/).map(node => node.props['children']);
    expect(names).toEqual(['Late', 'Due today', 'Any day']);
    expect(screen.getByText('Was for Nov 4')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('later-tasks'));
    expect(screen.getByText('Next week')).toBeTruthy();
  });

  it("Start on a task runs its timer, and its row's button becomes Stop", async () => {
    const id = await createTask(seed.userId, {title: 'Report', categoryId: seed.snacks});
    await show('Report');
    const row = () => within(screen.getByTestId(`task-${id}`));
    await fireEvent.press(row().getByRole('button', {name: 'Start'}));
    expect(await row().findByRole('button', {name: 'Stop'})).toBeTruthy();
    expect(await getRunningEntry(seed.userId)).toMatchObject({taskId: id, title: 'Report', categoryId: seed.snacks});
  });

  it('ticking one off can be undone', async () => {
    const id = await createTask(seed.userId, {title: 'Laundry'});
    await show('Laundry');
    await fireEvent.press(screen.getByRole('checkbox', {name: 'Mark Laundry as done'}));
    expect(await screen.findByText('Done: Laundry')).toBeTruthy();
    expect(await screen.findByRole('checkbox', {name: 'Mark Laundry as not done', checked: true})).toBeTruthy();
    expect((await getTaskById(id))?.doneAt).not.toBeNull();
    await press('Undo');
    expect(await screen.findByRole('checkbox', {name: 'Mark Laundry as done', checked: false})).toBeTruthy();
    expect((await getTaskById(id))?.doneAt).toBeNull();
  });
});

describe('the day', () => {
  it("shows the day's time, newest first, with what was spent during it, and the day's spending", async () => {
    await did('Walk', '08:00', '08:45');
    const lunch = await did('Lunch', '11:00', '11:30', TODAY, seed.snacks);
    await services.createExpense(seed.userId, 'Soup', 250, '', seed.snacks, `${TODAY}T11:10:00`);
    await services.createExpense(seed.userId, 'Bus', 40, '', seed.snacks, `${TODAY}T10:00:00`);
    await show('11:00 – 11:30 · Snacks');
    expect(screen.getAllByText(/ – /).map(node => node.props['children'])).toEqual([
      '11:30 – 12:00',
      '11:00 – 11:30 · Snacks',
      '08:45 – 11:00',
      '08:00 – 08:45',
    ]);
    expect(within(screen.getByTestId(`entry-${lunch}`)).getByText('₹250 spent')).toBeTruthy();
    expect(within(screen.getByTestId('timer-hero')).getByText('1 h 15 min')).toBeTruthy();
    expect(within(screen.getByTestId('day-spent')).getByText('₹290')).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`entry-${lunch}`));
    expect(navigate).toHaveBeenCalledWith('TimeEntryScreen', {entryId: lunch});
    // The time nobody wrote down, ready to be filled in.
    const gap = {startAt: at(TODAY, '08:45'), endAt: at(TODAY, '11:00')};
    await fireEvent.press(screen.getByTestId(`gap-${gap.startAt}`));
    expect(navigate).toHaveBeenCalledWith('TimeEntryScreen', {day: TODAY, ...gap});
  });

  it('steps back to the days before, each with its own time and money, and never past today', async () => {
    await did('Walk', '08:00', '08:45');
    await did('Cooking', '18:00', '20:00', YESTERDAY);
    await services.createExpense(seed.userId, 'Rice', 120, '', seed.snacks, `${YESTERDAY}T09:00:00`);
    await createTask(seed.userId, {title: 'Laundry'});
    await show('Laundry');
    // Today is the last day there is.
    await press('Next day, not available yet');
    expect(shownDay()).toBe('Today');
    expect(screen.queryByTestId('go-now')).toBeNull();

    await press('Previous day');
    expect(await screen.findByText('Cooking')).toBeTruthy();
    expect(shownDay()).toBe('Yesterday');
    expect(within(screen.getByTestId('timer-hero')).getByText('2 h')).toBeTruthy();
    expect(within(screen.getByTestId('day-spent')).getByText('₹120')).toBeTruthy();
    // Nothing is started or planned on a day gone by; time can be added to it.
    expect(screen.queryByRole('button', {name: 'Start timer'})).toBeNull();
    expect(screen.queryByText('Laundry')).toBeNull();
    await fireEvent.press(screen.getByTestId('add-time'));
    expect(navigate).toHaveBeenCalledWith('TimeEntryScreen', {day: YESTERDAY});

    await press('Previous day');
    expect(await screen.findByText('No time was recorded.')).toBeTruthy();
    expect(shownDay()).toBe('Wed, Nov 4');
    await press('Next day');
    expect(shownDay()).toBe('Yesterday');
    await fireEvent.press(screen.getByTestId('go-now'));
    expect(await screen.findByText('Laundry')).toBeTruthy();
    expect(screen.getByRole('button', {name: 'Next day, not available yet'})).toBeTruthy();
  });

  it('a swipe steps through the days as the arrows do, and a tap on the title goes to any day', async () => {
    await StorageService.removeItem('hint_seen_sideways'); // the views of the tests before
    await show('Press Start. You can name it when you finish.');
    const swipe = async (translationX: number) => {
      fireGestureHandler(getByGestureTestId('turn-pages'), [{translationX: 0}, {translationX}]);
      await act(() => jest.advanceTimersByTimeAsync(50));
    };
    expect(screen.getByTestId('swipe-hint')).toBeTruthy();
    await swipe(300);
    expect(shownDay()).toBe('Yesterday');
    expect(screen.queryByTestId('swipe-hint')).toBeNull(); // known now
    await swipe(-300);
    expect(shownDay()).toBe('Today');
    await swipe(-300); // tomorrow has no time yet
    expect(shownDay()).toBe('Today');

    const open = jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(({onChange}) => {
      onChange?.({type: 'set', nativeEvent: {timestamp: 0, utcOffset: 0}}, new Date(at('2026-10-12', '00:00')));
    });
    await fireEvent.press(screen.getByTestId('day-title'));
    expect(shownDay()).toBe('Mon, Oct 12');
    expect(formatDate(open.mock.calls[0]![0].maximumDate!)).toBe(TODAY);
    open.mockRestore();
  });

  it('a stretch of time or a task held down shows all that can be done with it', async () => {
    const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined);
    const walk = await did('Walk', '09:00', '10:00');
    const task = await createTask(seed.userId, {title: 'Laundry'});
    await show('Laundry');
    await fireEvent(screen.getByTestId(`entry-${walk}`), 'longPress');
    await fireEvent(screen.getByTestId(`task-${task}`), 'longPress');
    expect(sheet.mock.calls.map(([name, options]) => [name, (options?.payload as {title: string}).title])).toEqual([
      ['row-actions-sheet', 'Walk'],
      ['row-actions-sheet', 'Laundry'],
    ]);
    // Deleted from there it is gone from the list, and Undo has it back.
    const {onDelete} = sheet.mock.calls[0]![1]!.payload as {onDelete: () => void};
    await act(async () => onDelete());
    expect(await screen.findByText('Deleted: Walk, 1 h')).toBeTruthy();
    expect(screen.queryByTestId(`entry-${walk}`)).toBeNull();
    await press('Undo');
    expect(await screen.findByTestId(`entry-${walk}`)).toBeTruthy();
    sheet.mockRestore();
  });

  it('says on today’s page only that there is no backup, and opens the page to turn it on', async () => {
    await act(async () => setEntitlement({state: 'subscribed'}));
    backupReminderEnoughPreference.set(true);
    await show('autoBackup.reminder');
    await press('autoBackup.turnOn');
    expect(navigate).toHaveBeenCalledWith('AutoBackupScreen');
    await press('Previous day');
    expect(screen.queryByTestId('backup-reminder')).toBeNull();
    backupReminderEnoughPreference.set(false);
    await act(async () => resetEntitlement());
  });
});
