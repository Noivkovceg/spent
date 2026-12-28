/**
 * A task on its own page (Spent, stage 1): its name, the day it is for, its category and a note; the
 * time spent on it so far; and deleting it. Real LokiJS database, the app's own English, 6 Nov 2026.
 */
import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import en from '../../../../../src/i18n/locales/en.json';
import {TaskScreen} from '../../../../../src/features/time/screens/TaskScreen';
import {createTask, getTaskById, getTasks} from '../../../../../src/data/services/taskService';
import {createTimeEntry, getTimeEntryById} from '../../../../../src/data/services/timeService';
import {goBack} from '../../../../../src/platform/navigationUtils';
import {answerNextDialog, dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

let mockParams: {taskId?: string} | undefined;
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
  setMockTranslations({...english('time'), ...english('tasks'), ...english('common')});
  resetDialogs();
  jest.mocked(goBack).mockClear();
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  setMockTranslations({});
  jest.useRealTimers();
});

const show = async (taskId: string | undefined, title: string) => {
  mockParams = {taskId};
  await renderInApp(<TaskScreen />);
  await screen.findByRole('header', {name: title});
};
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
  await fireEvent.press(await screen.findByLabelText('Snacks'));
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

it('Delete asks first; the time spent on it stays', async () => {
  const id = await createTask(seed.userId, {title: 'Report'});
  const spent = await createTimeEntry(seed.userId, {
    taskId: id,
    startAt: at(TODAY, '10:00'),
    endAt: at(TODAY, '10:20'),
  });
  await show(id, 'Change task');
  answerNextDialog(false);
  await fireEvent.press(button('Delete this task'));
  expect(dialogsSaid()).toEqual(['warning: Delete this task? The time you spent on it stays.']);
  expect(await getTaskById(id)).not.toBeNull();
  await fireEvent.press(button('Delete this task'));
  await waitFor(() => expect(goBack).toHaveBeenCalled());
  expect(await getTaskById(id)).toBeNull();
  expect(await getTimeEntryById(spent)).toMatchObject({title: 'Report', taskId: null});
});
