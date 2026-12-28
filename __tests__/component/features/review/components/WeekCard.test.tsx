/**
 * "Last week" on Today (Spent): each figure with its difference in plain words, what changed most, one
 * sentence for a screen reader, a tap to that week on Stats and an X. The figures are domain/weekLookBack's.
 * Real LokiJS database and the app's own English, on Monday, 16 November 2026, weeks from Monday.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {WeekCard} from '../../../../../src/features/review/components/WeekCard';
import {createHabit, setHabitEntry} from '../../../../../src/data/services/habitService';
import {createRefund} from '../../../../../src/data/services/refundService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import type {IsoDay} from '../../../../../src/domain/types';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {weekLookBackHiddenPreference} from '../../../../../src/platform/weekLookBack';
import {weekStartPreference} from '../../../../../src/platform/weekStart';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';
import {createExpense} from '../../../../harness/services';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

// The first render loads every module the card draws with, which alone can take seconds on a busy machine.
jest.setTimeout(60_000);

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const settle = () => act(() => jest.advanceTimersByTimeAsync(300));

let seed: AccountsSeed;
let weekStart: ReturnType<typeof weekStartPreference.get>;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-16', '09:00'), advanceTimers: true});
  weekStart = weekStartPreference.get();
  weekStartPreference.set('monday');
  weekLookBackHiddenPreference.set(null);
  jest.mocked(navigate).mockClear();
  seed = await seedAccounts();
});
afterEach(() => {
  weekStartPreference.set(weekStart);
  weekLookBackHiddenPreference.set(null);
  jest.useRealTimers();
});

const pay = (title: string, amount: number, day: string) =>
  createExpense(seed.userId, title, amount, '', seed.snacks, `${day}T08:40:00`);
const walk = (day: string, to: string) =>
  createTimeEntry(seed.userId, {title: 'Walk', startAt: at(day, '10:00'), endAt: at(day, to)});
const keep = async (habit: string, days: readonly IsoDay[]) => {
  for (const day of days) {
    await setHabitEntry(habit, day, {state: 'done', value: 0});
  }
};
const show = async () => {
  await renderInApp(<WeekCard />);
  await settle();
};

it('says what the week came to, each next to the week before, and what changed most', async () => {
  for (const day of [2, 3, 4, 5, 6]) {
    await pay('Lunch', 10, `2026-11-0${day}`);
  }
  for (const day of [9, 10, 11, 12, 13]) {
    await pay('Lunch', 10, `2026-11-${String(day).padStart(2, '0')}`);
    await pay('Taxi', 7, `2026-11-${String(day).padStart(2, '0')}`);
  }
  await walk('2026-11-04', '12:30');
  await walk('2026-11-10', '11:00');
  const read = await createHabit(seed.userId, {title: 'Read', color: '#112233'});
  await keep(read, ['2026-11-05', '2026-11-06', '2026-11-10']);
  await show();
  expect(
    screen.getByRole('button', {
      name:
        'Last week, Time recorded, 1 h, 1 h 30 min less than the week before, ' +
        'Spent, ₹85, ₹35 more than the week before, ' +
        'Habits kept, 1 time, 1 fewer than the week before, Taxi cost ₹35 more',
    }),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId('open-last-week'));
  expect(navigate).toHaveBeenLastCalledWith('TabStack', {screen: 'ReportsScreen', params: {week: '2026-11-09'}});
});

it('leaves out what was not recorded, and a comparison with nothing', async () => {
  const shoes = await pay('Shoes', 60, '2026-10-20');
  await createRefund(shoes, {amount: 15, date: '2026-11-11', note: ''});
  await show();
  expect(screen.getByRole('button', {name: 'Last week, Spent, ₹15 back'})).toBeOnTheScreen();
  expect(screen.queryByText('Time recorded')).toBeNull();
  expect(screen.queryByText('Habits kept')).toBeNull();
});

it('says so when nothing changed, and counts habits kept more often', async () => {
  await pay('Lunch', 10, '2026-11-03');
  await pay('Lunch', 10, '2026-11-10');
  const read = await createHabit(seed.userId, {title: 'Read', color: '#112233'});
  await keep(read, ['2026-11-05', '2026-11-10', '2026-11-11', '2026-11-12']);
  await show();
  expect(
    screen.getByLabelText(
      'Last week, Spent, ₹10, The same as the week before, Habits kept, 3 times, 2 more than the week before',
    ),
  ).toBeOnTheScreen();
});

it('the X puts it away, and nothing is drawn for a week without records', async () => {
  await show();
  expect(screen.queryByTestId('week-look-back')).toBeNull();
  await act(async () => {
    await pay('Lunch', 10, '2026-11-10');
  });
  await settle();
  await fireEvent.press(screen.getByRole('button', {name: 'Hide last week'}));
  await settle();
  expect(screen.queryByTestId('week-look-back')).toBeNull();
  expect(weekLookBackHiddenPreference.get()).toBe('2026-11-09');
  expect(navigate).not.toHaveBeenCalled();
});
