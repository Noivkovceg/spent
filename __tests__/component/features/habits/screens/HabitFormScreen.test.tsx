/**
 * Adding and changing a habit (Spent, stage 3): the kinds, how often, the reminder and the timers that
 * tick it, each shown only when it is needed. Real LokiJS database, the app's own English, 6 Nov 2026.
 */
import '../../../../../src/i18n';
import React from 'react';
import {act, fireEvent, screen, waitFor} from '@testing-library/react-native';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {SheetManager} from 'react-native-actions-sheet';
import {HabitFormScreen} from '../../../../../src/features/habits/screens/HabitFormScreen';
import {createHabit, getHabitById, getHabits} from '../../../../../src/data/services/habitService';
import {bitOf, EVERY_DAY} from '../../../../../src/domain/weekdays';
import {goBack} from '../../../../../src/platform/navigationUtils';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {renderInApp} from '../../../../harness/render';

let mockParams: {habitId?: string} | undefined;
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/pro/reminders', () => ({
  reminderPermission: jest.fn(async () => 'granted'),
  requestReminderPermission: jest.fn(),
}));
jest.mock('../../../../../src/pro/producers', () => ({rerunProducers: jest.fn(async () => undefined)}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date('2026-11-06T12:00:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  jest.mocked(goBack).mockClear();
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  jest.useRealTimers();
});
const show = async (habitId?: string) => {
  mockParams = {habitId};
  await renderInApp(<HabitFormScreen />);
  await screen.findByRole('header', {name: habitId ? 'Edit habit' : 'Add a habit'});
};
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const choose = (name: string) => fireEvent.press(screen.getByRole('radio', {name}));
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', {name}));
/** Its words beside a stepper, which says them itself to a screen reader. */
const often = (words: string) => screen.queryByText(words, {includeHiddenElements: true});
const save = async () => {
  await press('Save');
  await waitFor(() => expect(goBack).toHaveBeenCalled());
};
const only = async () => {
  const habits = await getHabits(seed.userId);
  expect(habits).toHaveLength(1);
  return habits[0];
};

it('needs only a name: a yes or no for every day', async () => {
  await show();
  expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
  await type('Name', 'Read');
  await save();
  expect(await only()).toMatchObject({title: 'Read', kind: 'yesNo', times: 1, perDays: 1, reminderMinute: null});
});

it('so many days a week, once every few days, or a few times in some days', async () => {
  await show();
  await type('Name', 'Run');
  expect(often('3 times a week')).toBeNull();
  await choose('Some days a week');
  expect(often('3 times a week')).toBeTruthy();
  await press('More times');
  expect(often('4 times a week')).toBeTruthy();
  await choose('Every few days');
  expect(often('Every 2 days')).toBeTruthy();
  await press('More days');
  expect(often('Every 3 days')).toBeTruthy();
  await choose('A few times in some days');
  expect(often('4 times')).toBeTruthy();
  expect(often('In 14 days')).toBeTruthy();
  await press('Fewer times');
  await press('Fewer days');
  await save();
  expect(await only()).toMatchObject({times: 3, perDays: 13});
});

it('a number: at least or at most how much of what, over how long', async () => {
  await show();
  await type('Name', 'Coffee');
  await choose('A number');
  expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
  await choose('At most');
  await type('How much', '10');
  await type('Of what', 'cups');
  await choose('A week');
  await save();
  expect(await only()).toMatchObject({kind: 'number', targetKind: 'atMost', target: 10, unit: 'cups', perDays: 7});
});

it('a reminder at a time, on the weekdays wanted, with a question of its own', async () => {
  const open = jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(({onChange}) => {
    onChange?.({type: 'dismissed', nativeEvent: {timestamp: 0, utcOffset: 0}}, undefined);
  });
  await show();
  await type('Name', 'Swim');
  expect(screen.queryByText('On these days')).toBeNull();
  await fireEvent.press(screen.getByRole('switch', {name: 'Remind me'}));
  await press(/^At/);
  expect(screen.getByText('20:00')).toBeTruthy();
  open.mockImplementation(({onChange}) => {
    onChange?.({type: 'set', nativeEvent: {timestamp: 0, utcOffset: 0}}, new Date(2024, 0, 10, 7, 45));
  });
  await press(/^At/);
  expect(screen.getByText('07:45')).toBeTruthy();
  for (const day of ['Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Monday']) {
    await fireEvent.press(screen.getByRole('checkbox', {name: day}));
  }
  expect(screen.getByText('Pick at least one day')).toBeTruthy();
  expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
  await fireEvent.press(screen.getByRole('checkbox', {name: 'Monday'}));
  await type('What the reminder asks', 'Did you swim?');
  await save();
  expect(await only()).toMatchObject({reminderMinute: 465, reminderDays: bitOf(1), question: 'Did you swim?'});
});

it('ticked by a timer, by its name or by category, after so many minutes', async () => {
  await show();
  await type('Name', 'Read');
  await fireEvent.press(screen.getByRole('switch', {name: 'Tick it by itself when I time it'}));
  await type('Name of the timer', 'Reading');
  await type('After how many minutes', '');
  expect(screen.getByText('Write how many minutes')).toBeTruthy();
  await type('After how many minutes', '20');
  await choose('By category');
  expect(screen.getByText('Pick a category above first.')).toBeTruthy();
  expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
  await fireEvent.press(await screen.findByLabelText('Snacks'));
  expect(screen.getByText('Any timer in Snacks counts.')).toBeTruthy();
  await save();
  expect(await only()).toMatchObject({timerBy: 'category', categoryId: seed.snacks, timerMinutes: 20});
});

it('a number is filled with the minutes timed', async () => {
  await show();
  await choose('A number');
  await fireEvent.press(screen.getByRole('switch', {name: 'Fill it in by itself when I time it'}));
  expect(screen.getByText('The day gets the minutes you timed.')).toBeTruthy();
  expect(screen.queryByLabelText('After how many minutes')).toBeNull();
});

it('an icon and a colour are picked in their sheets', async () => {
  const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
  jest.spyOn(SheetManager, 'hide').mockResolvedValue(undefined);
  await show();
  await type('Name', 'Read');
  await press(/^Icon/);
  await press(/^Colour/);
  const [icon, color] = sheet.mock.calls.map(
    ([, options]) => (options?.payload as {onSelect: (value: string) => void}).onSelect,
  );
  await act(async () => {
    icon?.('dumbbell');
    color?.('#123456');
  });
  await save();
  expect(await only()).toMatchObject({icon: 'dumbbell', color: '#123456'});
});

it('changes one, puts it away, or deletes it with its days', async () => {
  const id = await createHabit(seed.userId, {title: 'Read', color: '#4588BB', note: 'A chapter', takesMinutes: 30});
  await show(id);
  expect(screen.getByLabelText('Note')).toHaveProp('value', 'A chapter');
  expect(screen.getByLabelText('How long it takes, in minutes')).toHaveProp('value', '30');
  await type('Name', 'Read more');
  await save();
  expect(await getHabitById(id)).toMatchObject({title: 'Read more', reminderDays: EVERY_DAY, takesMinutes: 30});
  await press('Archive this habit');
  await waitFor(async () => expect((await getHabitById(id))?.archivedAt).not.toBeNull());
  await press('Delete this habit');
  expect(await screen.findByText('Delete this habit and all its days? This cannot be undone.')).toBeTruthy();
});
