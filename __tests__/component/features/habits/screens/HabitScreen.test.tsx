/**
 * One habit's own page (Spent, stage 3): its strength, its months to tick, its charts, runs and notes.
 * Real LokiJS database, the app's own English, Friday 6 Nov 2026.
 */
import '../../../../../src/i18n';
import React from 'react';
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {HabitScreen} from '../../../../../src/features/habits/screens/HabitScreen';
import {createHabit, deleteHabit, setHabitEntry} from '../../../../../src/data/services/habitService';
import {shiftIsoDay} from '../../../../../src/domain/dates';
import {bitOf} from '../../../../../src/domain/weekdays';
import {goBack, navigate} from '../../../../../src/platform/navigationUtils';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {renderInApp} from '../../../../harness/render';

let mockParams: {habitId: string};
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

const TODAY = '2026-11-06';
let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date(`${TODAY}T12:00:00`), advanceTimers: true});
  setMockUses24HourClock(true);
  jest.mocked(goBack).mockClear();
  jest.mocked(navigate).mockClear();
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  jest.useRealTimers();
});
const show = async (habitId: string, title: string) => {
  mockParams = {habitId};
  await renderInApp(<HabitScreen />);
  await screen.findByRole('header', {name: title});
};
/** Kept on each of the `count` days before today, but for every tenth. */
const keep = async (id: string, count: number, value = 1) => {
  for (let back = 1; back <= count; back++) {
    if (back % 10 !== 0) {
      await setHabitEntry(id, shiftIsoDay(TODAY, -back), {state: 'done', value});
    }
  }
};
const dayOf = (id: string, day: string) => screen.getByTestId(`habit-day-${id}-${day}`);

it('a new one says how to begin, and shows no empty charts', async () => {
  const id = await createHabit(seed.userId, {title: 'Read', color: '#4588BB'});
  await show(id, 'Read');
  expect(screen.getByText('Every day')).toBeTruthy();
  expect(within(screen.getByTestId('habit-hero')).getByText('0%')).toBeTruthy();
  expect(screen.getByText('Tick the first day to begin')).toBeTruthy();
  for (const chart of ['strength-chart', 'history-chart', 'weekday-chart', 'best-streaks']) {
    expect(screen.queryByTestId(chart)).toBeNull();
  }
  await fireEvent.press(dayOf(id, TODAY));
  expect(await screen.findByText('It grows with every day you keep it')).toBeTruthy();
  expect(screen.getByTestId('strength-chart')).toBeTruthy();
});

it('says how strong it is and was, how long the run is, and how often it was done', async () => {
  const id = await createHabit(seed.userId, {
    title: 'Read',
    color: '#4588BB',
    reminderMinute: 1260,
    reminderDays: bitOf(1) + bitOf(5),
  });
  await keep(id, 60);
  await show(id, 'Read');
  expect(screen.getByText('Every day · Reminder at 21:00 on Mon, Fri')).toBeTruthy();
  const hero = within(screen.getByTestId('habit-hero'));
  expect(hero.getByText(/^Up from \d+% a month ago$/)).toBeTruthy();
  expect(hero.getByLabelText('in a row now, 9 days')).toBeTruthy();
  expect(hero.getByLabelText('done in all, 54 times')).toBeTruthy();
  const runs = within(screen.getByTestId('best-streaks'));
  expect(runs.getAllByText('9 days').length).toBeGreaterThan(1);
  expect(runs.getByText('Since Oct 28')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('edit-habit'));
  expect(navigate).toHaveBeenCalledWith('HabitFormScreen', {habitId: id});
});

it('its months can be gone through and ticked; a day still to come cannot', async () => {
  const id = await createHabit(seed.userId, {title: 'Read', color: '#4588BB'});
  await show(id, 'Read');
  const month = within(screen.getByTestId('habit-month'));
  expect(month.getByText('November 2026')).toBeTruthy();
  expect(screen.queryByTestId(`habit-day-${id}-2026-11-07`)).toBeNull();
  expect(screen.getByRole('button', {name: 'The month after'})).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', {name: 'The month before'}));
  expect(month.getByText('October 2026')).toBeTruthy();
  await fireEvent.press(dayOf(id, '2026-10-31'));
  await waitFor(() => expect(dayOf(id, '2026-10-31')).toBeChecked());
  await fireEvent.press(screen.getByRole('button', {name: 'The month after'}));
  expect(month.getByText('November 2026')).toBeTruthy();
});

it('the strength line says any day of it, by touch and with a screen reader', async () => {
  const id = await createHabit(seed.userId, {title: 'Read', color: '#4588BB'});
  await keep(id, 60);
  await show(id, 'Read');
  const line = screen.getByTestId('strength-line');
  await fireEvent(line, 'layout', {nativeEvent: {layout: {width: 316, height: 140, x: 0, y: 0}}});
  const value = () => (screen.getByTestId('strength-line').props['accessibilityValue'] as {text: string}).text;
  expect(value()).toMatch(/^Nov 6, 2026: \d+%$/);
  await fireEvent.press(line, {nativeEvent: {locationX: 0}});
  // Three months, whenever it began.
  expect(value()).toBe('Aug 8, 2026: 0%');
  await fireEvent(line, 'accessibilityAction', {nativeEvent: {actionName: 'increment'}});
  expect(value()).toMatch(/^Aug 10, 2026/);
  await fireEvent(line, 'accessibilityAction', {nativeEvent: {actionName: 'decrement'}});
  expect(value()).toMatch(/^Aug 8, 2026/);
  await fireEvent.press(screen.getByRole('button', {name: 'All'}));
  expect(value()).toMatch(/^Nov 6, 2026/);
  await fireEvent.press(line, {nativeEvent: {locationX: 0}});
  expect(value()).toMatch(/^Sep 8, 2026: \d%$/);
});

it('the history is by week, month, three months and year, each beside the one before', async () => {
  const id = await createHabit(seed.userId, {
    title: 'Pages',
    color: '#4588BB',
    kind: 'number',
    target: 10,
    unit: 'pages',
  });
  await keep(id, 60, 10);
  await show(id, 'Pages');
  expect(within(screen.getByTestId('habit-hero')).getByLabelText('altogether, 540 pages')).toBeTruthy();
  const chart = within(screen.getByTestId('history-chart'));
  expect(chart.getByText(/^The week before, up to the same day: \d+ pages$/)).toBeTruthy();
  await fireEvent.press(chart.getByRole('button', {name: /^Oct 25 – Oct 31: /}));
  expect(chart.getByText(/^The week before: \d+ pages$/)).toBeTruthy();
  await fireEvent.press(chart.getByRole('button', {name: 'Months'}));
  expect(chart.getByText('November 2026: 50 pages')).toBeTruthy();
  expect(chart.getByText(/^The month before, up to the same day: \d+ pages$/)).toBeTruthy();
  await fireEvent.press(chart.getByRole('button', {name: 'Every three months'}));
  expect(chart.getByText(/^The three months before, up to the same day: \d+ pages$/)).toBeTruthy();
  await fireEvent.press(chart.getByRole('button', {name: 'Years'}));
  expect(chart.getByText('There is nothing earlier to compare with yet')).toBeTruthy();
  const weekdays = within(screen.getByTestId('weekday-chart'));
  await fireEvent.press(weekdays.getByRole('button', {name: /^Tuesday: /}));
  expect(weekdays.getByText(/^Tuesday: [\d.]+ pages on average$/)).toBeTruthy();
});

it('lists what was written, and opens a day from its note', async () => {
  const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
  const id = await createHabit(seed.userId, {title: 'Read', color: '#4588BB', note: 'One chapter'});
  await setHabitEntry(id, '2026-11-02', {state: 'skipped', value: 0, note: 'Travelling'});
  await show(id, 'Read');
  expect(screen.getByText('One chapter')).toBeTruthy();
  expect(screen.getByText('Nov 2, 2026 · Skipped')).toBeTruthy();
  await fireEvent.press(screen.getByText('Travelling'));
  expect(sheet).toHaveBeenCalledWith('habit-day-sheet', {payload: expect.objectContaining({day: '2026-11-02'})});
});

it('goes back by itself once it was deleted', async () => {
  const id = await createHabit(seed.userId, {title: 'Read', color: '#4588BB'});
  await show(id, 'Read');
  await act(async () => {
    await deleteHabit(id);
  });
  await waitFor(() => expect(goBack).toHaveBeenCalled());
});
