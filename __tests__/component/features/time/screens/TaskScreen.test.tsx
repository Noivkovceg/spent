/**
 * A task on its own page (Spent, stage 1): its name, the day it is for, its category and a note; the
 * time spent on it so far; and deleting it. Real LokiJS database, the app's own English, 6 Nov 2026.
 */
import React from 'react';
import {act, fireEvent, screen, waitFor} from '@testing-library/react-native';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import en from '../../../../../src/i18n/locales/en.json';
import {TaskScreen} from '../../../../../src/features/time/screens/TaskScreen';
import {createTask, getSteps, getTaskById, getTasks} from '../../../../../src/data/services/taskService';
import {createTimeEntry, getTimeEntryById} from '../../../../../src/data/services/timeService';
import {goBack} from '../../../../../src/platform/navigationUtils';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

let mockParams: {taskId?: string; plannedDay?: string; startMinute?: number; title?: string} | undefined;
jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

const english = (namespace: 'time' | 'tasks' | 'common') =>
  Object.fromEntries(Object.entries(en[namespace]).map(([key, text]) => [`${namespace}.${key}`, String(text)]));

const TODAY = '2026-11-06';
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at(TODAY, '12:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations({
    ...english('time'),
    ...english('tasks'),
    ...english('common'),
    // The mock has no plurals: the form for more than one stands for both.
    'tasks.everyDays': en.tasks.everyDays_other,
    'tasks.everyWeeks': en.tasks.everyWeeks_other,
    'tasks.everyMonths': en.tasks.everyMonths_other,
  });
  resetDialogs();
  jest.mocked(goBack).mockClear();
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const show = async (taskId: string | undefined, title: string) => {
  mockParams = {taskId};
  await renderInApp(<TaskScreen />);
  await screen.findByRole('header', {name: title});
};
/** Lets a write and the read after it finish. waitFor with a check that reads the database would leave an act open. */
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));
const button = (name: string) => screen.getByRole('button', {name});
const day = (name: string) => screen.getByRole('radio', {name});

it('a new task needs a name; its day, category and note are optional, and all are kept', async () => {
  await show(undefined, 'New task');
  expect(button('Add a task')).toBeDisabled();
  await fireEvent.changeText(screen.getByPlaceholderText('What needs doing?'), '  ');
  expect(button('Add a task')).toBeDisabled();

  await fireEvent.changeText(screen.getByPlaceholderText('What needs doing?'), 'Laundry');
  expect(day('Any day')).toBeChecked();
  await fireEvent.press(day('Tomorrow'));
  expect(day('Tomorrow')).toBeChecked();
  // The rest is folded away until it is wanted.
  expect(screen.queryByPlaceholderText('Anything to remember')).toBeNull();
  await fireEvent.press(button('Category'));
  await fireEvent.press(await screen.findByLabelText('Snacks'));
  await fireEvent.press(button('Note'));
  await fireEvent.changeText(screen.getByPlaceholderText('Anything to remember'), ' whites only ');
  await fireEvent.press(button('Add a task'));
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  expect(await getTasks(seed.userId, 0)).toEqual([
    expect.objectContaining({
      title: 'Laundry',
      plannedDay: '2026-11-07',
      categoryId: seed.snacks,
      note: 'whites only',
      doneAt: null,
    }),
  ]);
});

it('any other day is picked in the calendar; Cancel there keeps the day it had', async () => {
  const id = await createTask(seed.userId, {title: 'Laundry', plannedDay: TODAY});
  const open = jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(({onChange}) => {
    onChange?.({type: 'dismissed', nativeEvent: {timestamp: 0, utcOffset: 0}}, undefined);
  });
  await show(id, 'Change task');
  expect(day('Today')).toBeChecked();
  await fireEvent.press(day('Pick a day'));
  expect(day('Today')).toBeChecked();
  open.mockImplementation(({onChange}) => {
    onChange?.({type: 'set', nativeEvent: {timestamp: 0, utcOffset: 0}}, new Date(at('2026-11-20', '12:00')));
  });
  await fireEvent.press(day('Pick a day'));
  expect(day('Fri, Nov 20')).toBeChecked();
  await fireEvent.press(button('Save'));
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  expect(await getTaskById(id)).toMatchObject({title: 'Laundry', plannedDay: '2026-11-20'});
});

it('says how long was spent on it so far; Any day takes its day off', async () => {
  const id = await createTask(seed.userId, {title: 'Report', plannedDay: '2026-11-04'});
  await createTimeEntry(seed.userId, {
    taskId: id,
    startAt: at('2026-11-04', '10:00'),
    endAt: at('2026-11-04', '11:00'),
  });
  await createTimeEntry(seed.userId, {taskId: id, startAt: at(TODAY, '10:00'), endAt: at(TODAY, '10:20')});
  await show(id, 'Change task');
  expect(await screen.findByText('Time spent on it so far: 1 h 20 min')).toBeTruthy();
  expect(day('Wed, Nov 4')).toBeChecked();
  await fireEvent.press(day('Any day'));
  await fireEvent.press(button('Save'));
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  expect((await getTaskById(id))?.plannedDay).toBeNull();
});

it('Delete closes the page and can be undone; the time spent on it stays', async () => {
  const id = await createTask(seed.userId, {title: 'Report'});
  const spent = await createTimeEntry(seed.userId, {
    taskId: id,
    startAt: at(TODAY, '10:00'),
    endAt: at(TODAY, '10:20'),
  });
  await show(id, 'Change task');
  await fireEvent.press(button('Delete this task'));
  expect(goBack).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Deleted: Report')).toBeTruthy();
  await fireEvent.press(button('Undo'));
  await act(() => jest.advanceTimersByTimeAsync(20_000));
  expect(await getTaskById(id)).not.toBeNull();

  await fireEvent.press(button('Delete this task'));
  await act(() => jest.advanceTimersByTimeAsync(20_000));
  expect(await getTaskById(id)).toBeNull();
  expect(await getTimeEntryById(spent)).toMatchObject({title: 'Report', taskId: null});
  expect(dialogsSaid()).toEqual([]);
});

/** Answers the next time picker with a time of day. */
const pickTime = (clock: string) =>
  jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(({onChange}) => {
    onChange?.({type: 'set', nativeEvent: {timestamp: 0, utcOffset: 0}}, new Date(at(TODAY, clock)));
  });

it('any other length is typed in minutes: the field takes the keyboard when it is asked for, not on a task that has one', async () => {
  await show(undefined, 'New task');
  await fireEvent.press(button('How long'));
  expect(screen.queryByTestId('task-minutes')).toBeNull();
  await fireEvent.press(day('Other'));
  expect(screen.getByLabelText('Minutes').props['autoFocus']).toBe(true);
  await screen.unmount();
  const task = await createTask(seed.userId, {title: 'Swimming', minutes: 50});
  await show(task, 'Change task');
  expect(screen.getByLabelText('Minutes').props['autoFocus']).toBe(false);
});

it('a time, a length, a repeat, a reminder and a star: each is there when asked for, and all are kept', async () => {
  await show(undefined, 'New task');
  await fireEvent.changeText(screen.getByPlaceholderText('What needs doing?'), 'Swimming');
  await fireEvent.press(button('Star this task'));
  expect(button('Take the star off')).toBeTruthy();

  // Something at a time is on some day: today, until another is picked.
  await fireEvent.press(button('Time'));
  expect(day('Today')).toBeChecked();
  pickTime('18:30');
  await fireEvent.press(button('What time?, Pick a time'));
  expect(button('What time?, 18:30')).toBeTruthy();

  await fireEvent.press(button('How long'));
  await fireEvent.press(day('45 min'));

  await fireEvent.press(button('Repeat'));
  await fireEvent.press(day('Weeks'));
  expect(screen.getByText('Every 1 weeks on Friday')).toBeTruthy();
  await fireEvent.press(button('Less often'));
  await fireEvent.press(screen.getByRole('checkbox', {name: 'Tuesday'}));
  expect(screen.getByText('Every 2 weeks on Tuesday and Friday')).toBeTruthy();
  await fireEvent.press(screen.getByRole('checkbox', {name: 'Friday'}));
  // The last weekday cannot be taken off: a week with no day never comes.
  await fireEvent.press(screen.getByRole('checkbox', {name: 'Tuesday'}));
  expect(screen.getByText('Every 2 weeks on Tuesday')).toBeTruthy();
  expect(screen.getByText('The first time is Tue, Nov 10.')).toBeTruthy();

  await fireEvent.press(button('Reminder'));
  await fireEvent.press(day('30 min before'));

  await fireEvent.press(button('Add a task'));
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  expect(await getTasks(seed.userId, 0)).toEqual([
    expect.objectContaining({
      title: 'Swimming',
      starred: true,
      plannedDay: '2026-11-10',
      startMinute: 18 * 60 + 30,
      minutes: 45,
      repeatEvery: 2,
      repeatUnit: 'week',
      repeatDays: 4,
      remindMinutes: 30,
    }),
  ]);
});

it('steps are written one after another; the one still being typed is kept by Save', async () => {
  await show(undefined, 'New task');
  await fireEvent.changeText(screen.getByPlaceholderText('What needs doing?'), 'Trip');
  await fireEvent.press(button('Steps'));
  const next = () => screen.getByPlaceholderText('Add a step');
  await fireEvent.changeText(next(), 'Tickets');
  await fireEvent(next(), 'submitEditing');
  expect(next().props['value']).toBe('');
  await fireEvent.changeText(next(), 'Bags');
  await fireEvent.press(button('Add a task'));
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  const [task] = (await getTasks(seed.userId, 0)).filter(one => one.parentId === null);
  expect((await getSteps(task?.id ?? '')).map(step => step.title)).toEqual(['Tickets', 'Bags']);
});

it('a saved task shows what was set, and its steps are ticked, renamed and removed at once', async () => {
  const id = await createTask(seed.userId, {
    title: 'Trip',
    plannedDay: '2026-11-30',
    repeatEvery: 1,
    repeatUnit: 'month',
  });
  await createTask(seed.userId, {title: 'Tickets', parentId: id});
  await createTask(seed.userId, {title: 'Bags', parentId: id});
  await show(id, 'Change task');
  expect(screen.getByText('tasks.everyMonthsEnd')).toBeTruthy();
  await fireEvent.press(await screen.findByRole('checkbox', {name: 'Mark Tickets as done'}));
  await settle();
  expect((await getSteps(id)).map(step => step.doneAt !== null)).toEqual([true, false]);
  await fireEvent.press(await screen.findByRole('button', {name: 'Change Bags'}));
  await fireEvent.changeText(screen.getByDisplayValue('Bags'), 'Two bags');
  await fireEvent(screen.getByDisplayValue('Two bags'), 'submitEditing');
  await settle();
  expect((await getSteps(id)).map(step => step.title)).toEqual(['Tickets', 'Two bags']);
  await fireEvent.press(await screen.findByRole('button', {name: 'Remove Tickets'}));
  await settle();
  expect((await getSteps(id)).map(step => step.title)).toEqual(['Two bags']);
  expect(goBack).not.toHaveBeenCalled();
});

it('opened from a place on the calendar it has that day, that time and those words', async () => {
  mockParams = {plannedDay: '2026-11-07', startMinute: 600, title: 'Market'};
  await renderInApp(<TaskScreen />);
  await screen.findByRole('header', {name: 'New task'});
  expect(day('Tomorrow')).toBeChecked();
  expect(button('What time?, 10:00')).toBeTruthy();
  // Any day takes the time off as well: a time is always on a day.
  await fireEvent.press(day('Any day'));
  expect(screen.queryByRole('button', {name: 'What time?, 10:00'})).toBeNull();
  await fireEvent.press(button('Add a task'));
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  expect(await getTasks(seed.userId, 0)).toEqual([
    expect.objectContaining({title: 'Market', plannedDay: null, startMinute: null}),
  ]);
});
