/** The habits on Today: only what the day asks for, those still to do first, ticked with a tap. */
import '../../../../../src/i18n';
import React from 'react';
import {act, fireEvent, screen, waitFor} from '@testing-library/react-native';
import {HabitsToday} from '../../../../../src/features/habits/components/HabitsToday';
import {createHabit, getEntriesOfHabit, setHabitEntry} from '../../../../../src/data/services/habitService';
import type {IsoDay} from '../../../../../src/domain/types';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

jest.setTimeout(30_000);

const TODAY = '2026-11-06';
let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date(`${TODAY}T12:00:00`), advanceTimers: true});
  seed = await seedAccounts();
});
afterEach(() => jest.useRealTimers());
const make = (title: string, over: Partial<Parameters<typeof createHabit>[1]> = {}) =>
  createHabit(seed.userId, {title, color: '#4588BB', ...over});
const done = (id: string, day: IsoDay = TODAY) => setHabitEntry(id, day, {state: 'done', value: 1});
const titles = () =>
  screen
    .queryAllByRole('button', {name: /, strength /})
    .map(row => String(row.props['accessibilityLabel']).split(',')[0]);

it('lists what the day asks for, those still to do first; one done often enough this week is not there', async () => {
  await done(await make('Read'));
  const walk = await make('Walk');
  await done(await make('Tidy up', {times: 1, perDays: 7}), '2026-11-04');
  await renderInApp(<HabitsToday day={TODAY} />);
  await screen.findByText('1 left today');
  expect(titles()).toEqual(['Walk', 'Read']);
  await fireEvent.press(screen.getByTestId(`habit-day-${walk}-${TODAY}`));
  await screen.findByText('All done');
  expect(await getEntriesOfHabit(walk)).toHaveLength(1);
  await fireEvent.press(screen.getByRole('button', {name: /^Walk, strength/}));
  expect(navigate).toHaveBeenCalledWith('HabitScreen', {habitId: walk});
});

it('folds away what is done once there are many', async () => {
  for (let i = 1; i <= 7; i++) {
    const id = await make(`Habit ${i}`);
    if (i <= 2) {
      await done(id);
    }
  }
  await renderInApp(<HabitsToday day={TODAY} />);
  await screen.findByText('5 left today');
  expect(titles()).toHaveLength(5);
  await fireEvent.press(screen.getByRole('button', {name: 'Show 2 that are done'}));
  expect(titles()).toHaveLength(7);
  await fireEvent.press(screen.getByRole('button', {name: 'Hide what is done'}));
  expect(titles()).toHaveLength(5);
});

it('on a day before says what was not done, without habits begun later', async () => {
  const read = await make('Read');
  await done(read, '2026-11-03');
  await done(await make('New one'));
  await renderInApp(<HabitsToday day="2026-11-05" />);
  await screen.findByText('1 not done');
  expect(titles()).toEqual(['Read']);
});

it('takes no room when there are none', async () => {
  await renderInApp(<HabitsToday day={TODAY} />);
  await act(async () => jest.advanceTimersByTimeAsync(100));
  await waitFor(() => expect(screen.queryByText('Habits')).toBeNull());
});
