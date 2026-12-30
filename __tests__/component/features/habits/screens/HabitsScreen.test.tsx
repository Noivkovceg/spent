/**
 * The Habits tab (Spent, stage 3): ready habits to begin with, ticking the last days, what is still to
 * do, sorting, the order and the archive. Real LokiJS database, the app's own English, 6 Nov 2026.
 */
import '../../../../../src/i18n';
import React from 'react';
import {Text} from 'react-native';
import {act, fireEvent, screen, waitFor} from '@testing-library/react-native';
import {fireGestureHandler, getByGestureTestId} from 'react-native-gesture-handler/jest-utils';
import {SheetManager} from 'react-native-actions-sheet';
import {HabitsScreen} from '../../../../../src/features/habits/screens/HabitsScreen';
import {habitsViewPreference} from '../../../../../src/features/habits/habitsView';
import {
  createHabit,
  getEntriesOfHabit,
  getHabits,
  setHabitArchived,
  setHabitEntry,
} from '../../../../../src/data/services/habitService';
import {shiftIsoDay} from '../../../../../src/domain/dates';
import type {IsoDay} from '../../../../../src/domain/types';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

const TODAY = '2026-11-06';
let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date(`${TODAY}T12:00:00`), advanceTimers: true});
  jest.mocked(navigate).mockClear();
  habitsViewPreference.set('mine');
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const make = (title: string, over: Partial<Parameters<typeof createHabit>[1]> = {}) =>
  createHabit(seed.userId, {title, color: '#4588BB', icon: 'book-open', ...over});
const show = async (first: string | RegExp) => {
  await renderInApp(<HabitsScreen />);
  await screen.findAllByText(first);
};
const dayOf = (id: string, day: string = TODAY) => screen.getByTestId(`habit-day-${id}-${day}`);
const order = () =>
  screen
    .getAllByRole('button', {name: /, strength /})
    .map(row => String(row.props['accessibilityLabel']).split(',')[0]);

it('with no habits it explains itself; a ready one is added with one tap and can be undone', async () => {
  await show('Small things, done often');
  await fireEvent.press(screen.getByRole('button', {name: /Drink water/}));
  expect(await screen.findByText('Drink water added')).toBeTruthy();
  expect(await getHabits(seed.userId)).toMatchObject([{title: 'Drink water', kind: 'number', target: 8}]);
  await waitFor(() => expect(screen.queryByTestId('habits-empty')).toBeNull());
  await fireEvent.press(screen.getByRole('button', {name: 'Undo'}));
  await screen.findByTestId('habits-empty');
  await fireEvent.press(screen.getByRole('button', {name: 'Add a habit'}));
  expect(navigate).toHaveBeenCalledWith('HabitFormScreen', {});
  await fireEvent.press(screen.getByTestId('habits-import'));
  expect(navigate).toHaveBeenCalledWith('LoopImportScreen');
});

it('ticks a day with a tap, says so, counts what is left, and takes it back', async () => {
  const read = await make('Read');
  await make('Walk');
  await show('2 left today');
  expect(dayOf(read)).not.toBeChecked();
  expect(dayOf(read)).toHaveProp('accessibilityLabel', 'Read, Friday, November 6: Nothing said');
  await fireEvent.press(dayOf(read));
  await waitFor(() => expect(dayOf(read)).toBeChecked());
  expect(screen.getByText('Read done')).toBeTruthy();
  expect(screen.getByText('1 left today')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', {name: 'Undo'}));
  await waitFor(() => expect(dayOf(read)).not.toBeChecked());
  // Yesterday, forgotten: a column to the left.
  await fireEvent.press(dayOf(read, '2026-11-05'));
  await waitFor(() => expect(dayOf(read, '2026-11-05')).toBeChecked());
  expect(await getEntriesOfHabit(read)).toMatchObject([{day: '2026-11-05', state: 'done'}]);
});

it('holding a day, or its screen-reader action, opens all that can be said of it; a number always asks', async () => {
  const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
  const read = await make('Read');
  const water = await make('Water', {kind: 'number', target: 8, unit: 'glasses'});
  await setHabitEntry(water, TODAY, {state: 'done', value: 3});
  await show('2 left today');
  await fireEvent(dayOf(read), 'longPress');
  await fireEvent(dayOf(read), 'accessibilityAction', {nativeEvent: {actionName: 'longpress'}});
  await fireEvent.press(dayOf(water));
  expect(
    sheet.mock.calls.map(([id, options]) => [id, (options?.payload as {habit: {title: string}}).habit.title]),
  ).toEqual([
    ['habit-day-sheet', 'Read'],
    ['habit-day-sheet', 'Read'],
    ['habit-day-sheet', 'Water'],
  ]);
  expect(dayOf(water)).toHaveProp('accessibilityLabel', 'Water, Friday, November 6: 3 glasses');
  expect(screen.getByText('3')).toBeTruthy();
});

it('opens a habit from its row, whose strength is said with how often it is for', async () => {
  const read = await make('Read', {times: 3, perDays: 7});
  await show('Read');
  await fireEvent.press(screen.getByRole('button', {name: 'Read, strength 0%, 3 times a week'}));
  expect(navigate).toHaveBeenCalledWith('HabitScreen', {habitId: read});
});

it('from three on they can be sorted, and the choice is kept', async () => {
  const walk = await make('Walk');
  await make('Zebra');
  await make('Art');
  await setHabitEntry(walk, TODAY, {state: 'done', value: 1});
  await setHabitEntry(walk, shiftIsoDay(TODAY, -1), {state: 'done', value: 1});
  await show('2 left today');
  const choose = (name: string) => fireEvent.press(screen.getByRole('radio', {name}));
  expect(order()).toEqual(['Walk', 'Zebra', 'Art']);
  await choose('By name');
  expect(order()).toEqual(['Art', 'Walk', 'Zebra']);
  await choose('Still to do');
  expect(order()).toEqual(['Zebra', 'Art']);
  await choose('Strongest first');
  expect(order()[0]).toBe('Walk');
  expect(habitsViewPreference.get()).toBe('strong');
  // Their own order is the only one there is to change.
  expect(screen.queryByText('Change the order')).toBeNull();
});

it('with everything done, "still to do" says so instead of an empty card', async () => {
  for (const title of ['A', 'B', 'C']) {
    await setHabitEntry(await make(title), TODAY, {state: 'done', value: 1});
  }
  habitsViewPreference.set('todo');
  await show('All done');
  expect(screen.getAllByText('All done')).toHaveLength(2);
});

it('puts them in another order by dragging, or by the moves of a screen reader', async () => {
  await make('First');
  await make('Second');
  await show('First');
  await fireEvent.press(screen.getByRole('button', {name: 'Change the order'}));
  expect(screen.queryAllByRole('checkbox')).toEqual([]);
  const row = screen.getAllByLabelText(/Second/).find(node => node.props['accessibilityActions'] !== undefined);
  if (!row) {
    throw new Error('the row has no moves for a screen reader');
  }
  await fireEvent(row, 'accessibilityAction', {nativeEvent: {actionName: 'moveUp'}});
  await fireEvent.press(screen.getByRole('button', {name: 'Done'}));
  await waitFor(() => expect(order()).toEqual(['Second', 'First']));
  expect((await getHabits(seed.userId)).map(({title}) => title)).toEqual(['Second', 'First']);
});

it('keeps the archived ones apart, to look at and to bring back', async () => {
  await make('Read');
  const old = await make('Old one');
  await setHabitArchived(old, true);
  await show('Read');
  expect(screen.queryByText('Old one')).toBeNull();
  await fireEvent.press(screen.getByTestId('archived-habits'));
  await fireEvent.press(screen.getByText('Old one'));
  expect(navigate).toHaveBeenCalledWith('HabitScreen', {habitId: old});
  await fireEvent.press(screen.getByRole('button', {name: 'Bring back'}));
  expect(await screen.findByText('Old one is back in the list')).toBeTruthy();
  await waitFor(() => expect(order()).toEqual(['Read', 'Old one']));
});

it('the days before are a screenful at a time, by swipe or arrow, to tick what was forgotten', async () => {
  const read = await make('Read');
  await show('Read');
  const days = () =>
    screen.getAllByTestId(new RegExp(`^habit-day-${read}-`)).map(cell => String(cell.props['testID']).slice(-10));
  const now = days();
  expect(now.at(-1)).toBe(TODAY);
  await fireEvent.press(screen.getByRole('button', {name: 'Later days, not yet'}));
  expect(days()).toEqual(now);

  fireGestureHandler(getByGestureTestId('turn-pages'), [{translationX: 0}, {translationX: 600}]);
  await waitFor(() => expect(days().at(-1)).toBe(shiftIsoDay(now[0] as IsoDay, -1)));
  expect(days()).toHaveLength(now.length);
  const forgotten = days()[0]!;
  await fireEvent.press(dayOf(read, forgotten));
  await waitFor(() => expect(dayOf(read, forgotten)).toBeChecked());
  expect(await getEntriesOfHabit(read)).toMatchObject([{day: forgotten, state: 'done'}]);

  await fireEvent.press(screen.getByRole('button', {name: 'Later days'}));
  expect(days()).toEqual(now);
  await fireEvent.press(screen.getByRole('button', {name: 'Earlier days'}));
  await fireEvent.press(screen.getByRole('button', {name: 'Earlier days'}));
  await fireEvent.press(screen.getByTestId('go-now'));
  expect(days()).toEqual(now);
});

it('a habit held down can be opened, changed and put away, which can be undone', async () => {
  const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined);
  const read = await make('Read');
  await make('Walk');
  await show('Read');
  await fireEvent(screen.getByRole('button', {name: /^Read, strength/}), 'longPress');
  const menu = sheet.mock.calls.at(-1)![1]!.payload as {
    onEdit: () => void;
    extraActions: Array<{name: string; onPress: () => void}>;
  };
  menu.onEdit();
  expect(navigate).toHaveBeenLastCalledWith('HabitFormScreen', {habitId: read});
  const [open, archive] = menu.extraActions;
  open!.onPress();
  expect(navigate).toHaveBeenLastCalledWith('HabitScreen', {habitId: read});
  await act(async () => archive!.onPress());
  await waitFor(() => expect(order()).toEqual(['Walk']));
  await fireEvent.press(screen.getByRole('button', {name: 'Undo'}));
  await waitFor(() => expect(order()).toEqual(['Read', 'Walk']));
});

it('shows the suggestions handed to it', async () => {
  await make('Read');
  const Free = () => <Text>half an hour free</Text>;
  await renderInApp(<HabitsScreen suggestions={Free} />);
  expect(await screen.findByText('half an hour free')).toBeTruthy();
});
