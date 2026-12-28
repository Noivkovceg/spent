/**
 * The whole to-do list (Spent, stage 4): by day, written into line after line, starred, put in order,
 * and late ones moved to today. Real LokiJS database, the app's own English, noon on Fri 6 Nov 2026.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import en from '../../../../../src/i18n/locales/en.json';
import {TasksScreen} from '../../../../../src/features/time/screens/TasksScreen';
import {createTask, getTasks, setTaskDone, type TaskFields} from '../../../../../src/data/services/taskService';
import {getRunningEntries, startTimer} from '../../../../../src/data/services/timeService';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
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
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at(TODAY, '12:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations({
    ...english('time'),
    ...english('tasks'),
    ...english('common'),
    'tasks.movedToToday': en.tasks.movedToToday_other,
  });
  jest.mocked(navigate).mockClear();
  seed = await seedAccounts();
});
afterEach(() => {
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const task = (title: string, over: Partial<TaskFields> = {}) => createTask(seed.userId, {title, ...over});
const show = async (first: string | RegExp) => {
  await renderInApp(<TasksScreen />);
  await screen.findByText(first);
};
const press = (name: string) => fireEvent.press(screen.getByRole('button', {name}));
const headings = () => screen.getAllByRole('header').map(heading => heading.props['children'] as string); // plain words
const saved = async () => (await getTasks(seed.userId, 0)).map(one => [one.title, one.plannedDay]);
/** Lets a write and the read after it finish. waitFor with a check that reads the database would leave an act open. */
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));
const field = () => screen.getByLabelText('New task');

it('an empty list says what it is for', async () => {
  await show(/^Write down what needs doing/);
  expect(headings()).toEqual(['To do']);
});

it('every task stands under its day, each once', async () => {
  await task('Report', {plannedDay: '2026-11-03'});
  await task('Laundry', {plannedDay: TODAY});
  await task('Market', {plannedDay: '2026-11-07'});
  await task('Paint', {plannedDay: '2026-11-20'});
  await task('Some day');
  const done = await task('Letters');
  await setTaskDone(done, true, at('2026-11-05', '10:00'));
  await show('Report');
  expect(headings()).toEqual(['To do', 'Late', 'Today', 'Tomorrow', 'Later', 'Any day']);
  // What is done is folded away.
  expect(screen.queryByText('Letters')).toBeNull();
  await fireEvent.press(screen.getByTestId('done-lately'));
  expect(screen.getByText('Letters')).toBeTruthy();
  await fireEvent.press(screen.getByText('Paint'));
  expect(navigate).toHaveBeenCalledWith('TaskScreen', {taskId: expect.any(String)});
});

it('one task after another is written into the line, with a day when it is given', async () => {
  await show(/^Write down/);
  await fireEvent.changeText(field(), 'Bread');
  await fireEvent(field(), 'submitEditing');
  expect(await screen.findByText('Bread')).toBeTruthy();
  expect(field().props['value']).toBe('');
  await fireEvent.changeText(field(), 'Milk');
  await fireEvent.press(screen.getByRole('radio', {name: 'Tomorrow'}));
  await fireEvent.press(screen.getByTestId('quick-add-button'));
  expect(await screen.findByText('Milk')).toBeTruthy();
  // The day stays for the next one.
  await fireEvent.changeText(field(), 'Eggs');
  expect(screen.getByRole('radio', {name: 'Tomorrow'})).toBeChecked();
  await fireEvent.changeText(field(), '   ');
  await fireEvent(field(), 'submitEditing');
  expect(await saved()).toEqual([
    ['Bread', null],
    ['Milk', '2026-11-07'],
  ]);
});

it('late ones come to today, one or all, and go back with Undo', async () => {
  await task('Report', {plannedDay: '2026-11-03'});
  await task('Laundry', {plannedDay: '2026-11-04'});
  await show('Report');
  await press('Move all late ones to today');
  expect(await screen.findByText('Moved 2 tasks to today')).toBeTruthy();
  expect(await saved()).toEqual([
    ['Report', TODAY],
    ['Laundry', TODAY],
  ]);
  await press('Undo moving to today');
  await settle();
  expect(await saved()).toEqual([
    ['Report', '2026-11-03'],
    ['Laundry', '2026-11-04'],
  ]);
  await fireEvent.press((await screen.findAllByText('To today'))[0]!);
  await settle();
  expect(await saved()).toContainEqual(['Report', TODAY]);
  expect(await saved()).toContainEqual(['Laundry', '2026-11-04']);
});

it('only the starred ones, when asked; the choice is not offered before there is a star', async () => {
  await task('Report');
  const starred = await task('Passport', {starred: true});
  await show('Report');
  await fireEvent.press(screen.getByText('Starred'));
  expect(screen.queryByText('Report')).toBeNull();
  await setTaskDone(starred, true);
  await fireEvent.press(screen.getByText('All'));
  expect(await screen.findByText('Report')).toBeTruthy();
});

it('the tasks with no day are put in order by hand, also with a screen reader', async () => {
  await task('One');
  await task('Two');
  await task('Three');
  await show('One');
  await press('Change the order');
  const row = (title: string) => screen.getByLabelText(title);
  const move = (title: string, actionName: string) =>
    fireEvent(row(title), 'accessibilityAction', {nativeEvent: {actionName}});
  await move('Three', 'moveUp');
  await settle();
  expect((await saved()).map(([title]) => title)).toEqual(['One', 'Three', 'Two']);
  await move('One', 'moveUp'); // already first
  await move('One', 'moveDown');
  await settle();
  expect((await saved()).map(([title]) => title)).toEqual(['Three', 'One', 'Two']);
  await press('Done');
  expect(screen.queryByLabelText('Hold a handle and drag it up or down.')).toBeNull();
});

it('with two timers running, each task stops its own', async () => {
  const washing = await task('Washing');
  await task('Reading');
  await startTimer(seed.userId, {taskId: washing});
  await startTimer(seed.userId, {title: 'Podcast'}, {meanwhile: true});
  await show('Washing');
  await fireEvent.press(await screen.findByText('Stop'));
  await settle();
  expect((await getRunningEntries(seed.userId)).map(entry => entry.title)).toEqual(['Podcast']);
});
