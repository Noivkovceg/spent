/**
 * One task in the list (Spent, stage 1). Its taps are proved on the Today screen; here: what a screen
 * reader can do with the row, which is one element to it, and what a done or late task says.
 */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import en from '../../../../../src/i18n/locales/en.json';
import {TaskRow} from '../../../../../src/features/time/components/TaskRow';
import {PLAIN_TASK_PLAN, type TaskData} from '../../../../../src/domain/time';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {renderWithTheme} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));

const english = (namespace: 'time' | 'tasks') =>
  Object.fromEntries(Object.entries(en[namespace]).map(([key, text]) => [`${namespace}.${key}`, text]));
beforeEach(() => setMockTranslations({...english('time'), ...english('tasks')}));
afterEach(() => setMockTranslations({}));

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
const on = {onOpen: jest.fn(), onTick: jest.fn(), onStart: jest.fn(), onStop: jest.fn()};
beforeEach(() => jest.clearAllMocks());
const show = (over: Partial<TaskData> = {}, running = false) =>
  renderWithTheme(
    <TaskRow task={{...TASK, ...over}} category={undefined} today="2026-11-06" running={running} {...on} />,
  );
const row = () => screen.getByTestId('task-t1');
const act = (actionName: string) => fireEvent(row(), 'accessibilityAction', {nativeEvent: {actionName}});
const offered = () => (row().props['accessibilityActions'] as Array<{label: string}>).map(action => action.label); // the row's own list

it('offers ticking off and the timer to a screen reader, in the words of the moment', async () => {
  await show();
  expect(row().props['accessibilityLabel']).toBe('Laundry, Was for Nov 4');
  expect(offered()).toEqual(['Mark Laundry as done', 'Start timer']);
  await act('tick');
  expect(on.onTick).toHaveBeenCalledTimes(1);
  await act('timer');
  expect(on.onStart).toHaveBeenCalledTimes(1);
  await fireEvent.press(row());
  expect(on.onOpen).toHaveBeenCalledTimes(1);
});

it('while its timer runs the same action stops it', async () => {
  await show({}, true);
  expect(offered()).toEqual(['Mark Laundry as done', 'Stop']);
  await act('timer');
  expect(on.onStop).toHaveBeenCalledTimes(1);
  expect(on.onStart).not.toHaveBeenCalled();
});

it('done, it can only be opened again: it is not late, and no timer starts on it', async () => {
  await show({doneAt: 1});
  expect(offered()).toEqual(['Mark Laundry as not done']);
  expect(screen.queryByText(/Was for/)).toBeNull();
  expect(screen.queryByRole('button', {name: 'Start'})).toBeNull();
});
