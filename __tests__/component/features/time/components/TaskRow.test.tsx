/**
 * One task in the list (Spent, stage 1). Its taps are proved on the Today screen; here: what a screen
 * reader can do with the row, which is one element to it, and what a done or late task says.
 */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import en from '../../../../../src/i18n/locales/en.json';
import {TaskRow} from '../../../../../src/features/time/components/TaskRow';
import {PLAIN_TASK_PLAN, type TaskData} from '../../../../../src/domain/time';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {renderWithTheme} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));

const english = (namespace: 'time' | 'tasks' | 'common') =>
  Object.fromEntries(Object.entries(en[namespace]).map(([key, text]) => [`${namespace}.${key}`, text]));
beforeEach(() => {
  setMockUses24HourClock(true);
  setMockTranslations({...english('time'), ...english('tasks'), ...english('common')});
});
afterEach(() => {
  resetLocalizeMock();
  setMockTranslations({});
});

const TASK: TaskData = {
  id: 't1',
  userId: 'u1',
  title: 'Laundry',
  note: '',
  categoryId: null,
  plannedDay: '2026-11-04',
  doneAt: null,
  sortOrder: 1,
  ...PLAIN_TASK_PLAN,
};
const on = {onOpen: jest.fn(), onTick: jest.fn(), onStart: jest.fn(), onStop: jest.fn(), onMenu: jest.fn()};
beforeEach(() => jest.clearAllMocks());
const show = (over: Partial<TaskData> = {}, props: Partial<React.ComponentProps<typeof TaskRow>> = {}) =>
  renderWithTheme(<TaskRow task={{...TASK, ...over}} category={undefined} today="2026-11-06" {...on} {...props} />);
const row = () => screen.getByTestId('task-t1');
const act = (actionName: string) => fireEvent(row(), 'accessibilityAction', {nativeEvent: {actionName}});
const offered = () => (row().props['accessibilityActions'] as Array<{label: string}>).map(action => action.label); // the row's own list

it('offers ticking off and the timer to a screen reader, in the words of the moment', async () => {
  await show();
  expect(row().props['accessibilityLabel']).toBe('Laundry, Was for Nov 4');
  expect(offered()).toEqual(['Mark Laundry as done', 'Start timer', 'More actions']);
  await act('tick');
  expect(on.onTick).toHaveBeenCalledTimes(1);
  await act('timer');
  expect(on.onStart).toHaveBeenCalledTimes(1);
  await fireEvent.press(row());
  expect(on.onOpen).toHaveBeenCalledTimes(1);
});

it('while its timer runs the same action stops it', async () => {
  await show({}, {runningEntryId: 'e7'});
  expect(offered()).toEqual(['Mark Laundry as done', 'Stop', 'More actions']);
  await act('timer');
  // Several may run at once: it is this task's that stops.
  expect(on.onStop).toHaveBeenCalledWith('e7');
  expect(on.onStart).not.toHaveBeenCalled();
});

it('held down, or by a screen reader, everything that can be done with it is asked for', async () => {
  await show({}, {runningEntryId: 'e7'});
  await fireEvent(row(), 'longPress');
  await act('menu');
  expect(on.onMenu.mock.calls).toEqual([
    [{...TASK}, 'e7'],
    [{...TASK}, 'e7'],
  ]);
  expect(on.onOpen).not.toHaveBeenCalled();
});

it('done, it can only be opened again: it is not late, and no timer starts on it', async () => {
  await show({doneAt: 1});
  expect(offered()).toEqual(['Mark Laundry as not done', 'More actions']);
  expect(screen.queryByText(/Was for/)).toBeNull();
  expect(screen.queryByRole('button', {name: 'Start'})).toBeNull();
});

const HOUR = 3_600_000;

it('says its time, its steps, and the time used next to what was planned', async () => {
  await show(
    {plannedDay: '2026-11-06', startMinute: 570, minutes: 45, starred: true, repeatEvery: 1, repeatUnit: 'day'},
    {progress: {stepsDone: 2, steps: 5, usedMs: HOUR}},
  );
  expect(screen.getByText('09:30 · 2 of 5 steps · 1 h of 45 min planned')).toBeTruthy();
  expect(row().props['accessibilityLabel']).toBe(
    'Laundry, Starred, Repeats, 09:30, 2 of 5 steps, 1 h of 45 min planned',
  );
});

it('says only what there is: a plan with no time used, or time used with no plan', async () => {
  await show({plannedDay: null, minutes: 45});
  expect(screen.getByText('45 min planned')).toBeTruthy();
  await screen.unmount();
  await show({plannedDay: null}, {progress: {stepsDone: 0, steps: 0, usedMs: HOUR}});
  expect(screen.getByText('1 h so far')).toBeTruthy();
});

it('with a time and a length says from when to when, and under its own day not the date again', async () => {
  await show({plannedDay: '2026-11-07', startMinute: 960, minutes: 30}, {dayKnown: true});
  expect(screen.getByText('16:00 – 16:30')).toBeTruthy();
});

it('a late one can be moved to today in one tap, where that is offered', async () => {
  const onToday = jest.fn();
  await show({}, {onToday});
  expect(offered()).toEqual(['Mark Laundry as done', 'To today', 'Start timer', 'More actions']);
  await fireEvent.press(screen.getByText('To today'));
  await act('today');
  expect(onToday).toHaveBeenCalledTimes(2);
  expect(on.onOpen).not.toHaveBeenCalled();
});
