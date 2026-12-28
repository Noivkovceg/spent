/**
 * One line of the usual week: made, changed from today on, removed. Real LokiJS database, the app's own
 * English, noon on Friday, 6 Nov 2026.
 */
import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {BlockRuleScreen} from '../../../../../src/features/calendar/screens/BlockRuleScreen';
import {getBlockRules} from '../../../../../src/data/services/blockService';
import {goBack} from '../../../../../src/platform/navigationUtils';
import {answerNextDialog, dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {TODAY, at, calendarEnglish, seedWeek} from '../../../../harness/calendarSeed';
import {renderInApp} from '../../../../harness/render';

let mockParams: {ruleId?: string; weekday?: number; startMinute?: number} | undefined;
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

let userId: string;
/** What the phone's own clock dialog gives back; null is Cancel. */
let picked: string | null;
beforeEach(async () => {
  jest.useFakeTimers({now: at('12:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
  resetDialogs();
  jest.mocked(goBack).mockClear();
  jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(({onChange}) => {
    const event = {type: picked ? 'set' : 'dismissed', nativeEvent: {timestamp: 0, utcOffset: 0}} as const;
    onChange?.(event, picked ? new Date(at(picked)) : undefined);
  });
  ({userId} = await seedAccounts());
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const show = async (params: typeof mockParams, title: string) => {
  mockParams = params;
  await renderInApp(<BlockRuleScreen />);
  await screen.findByRole('header', {name: title});
};
const pick = async (field: string, time: string | null) => {
  picked = time;
  await fireEvent.press(screen.getByRole('button', {name: field}));
};
const press = (name: string) => fireEvent.press(screen.getByRole('button', {name}));
const left = () => waitFor(() => expect(goBack).toHaveBeenCalled());

it('a new one needs a name and a day, and says how long it lasts, over midnight too', async () => {
  await show({}, 'New time block');
  expect(screen.getByRole('button', {name: 'Add'})).toBeDisabled();
  await fireEvent.changeText(screen.getByPlaceholderText('Work, sleep, school…'), 'Night shift');
  expect(screen.getByRole('button', {name: 'Add'})).not.toBeDisabled();
  expect(screen.getByText('It lasts 1 h')).toBeTruthy();
  await pick('Starts, 09:00', '22:00');
  await pick('Ends, 10:00', '06:30');
  expect(screen.getByText('It lasts 8 h 30 min and ends the next day')).toBeTruthy();
  await pick('Ends, 06:30', null); // Cancel keeps it

  // Work days to start with; taking all five off leaves no day.
  for (const weekday of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) {
    await fireEvent.press(screen.getByRole('checkbox', {name: weekday, checked: true}));
  }
  expect(screen.getByText('Pick at least one day.')).toBeTruthy();
  expect(screen.getByRole('button', {name: 'Add'})).toBeDisabled();
  await fireEvent.press(screen.getByRole('checkbox', {name: 'Sunday'}));
  await press('Add');
  await left();
  expect(await getBlockRules(userId)).toEqual([
    expect.objectContaining({title: 'Night shift', days: 1, startMinute: 1320, endMinute: 390, fromDay: TODAY}),
  ]);
});

it('opens on the day and time it was asked for, in a colour no other block has', async () => {
  await seedWeek(userId);
  await show({weekday: 6, startMinute: 600}, 'New time block');
  expect(screen.getByRole('checkbox', {name: 'Saturday', checked: true})).toBeTruthy();
  expect(screen.getByRole('checkbox', {name: 'Monday', checked: false})).toBeTruthy();
  expect(screen.getByRole('button', {name: 'Starts, 10:00'})).toBeTruthy();
  await press('Every day');
  await fireEvent.changeText(screen.getByPlaceholderText('Work, sleep, school…'), 'School');
  const before = (await getBlockRules(userId)).map(rule => rule.color);
  await press('Add');
  await left();
  const school = (await getBlockRules(userId)).find(rule => rule.title === 'School');
  expect(school).toMatchObject({days: 127, startMinute: 600, endMinute: 660});
  expect(before).not.toContain(school?.color);
});

it('a change counts from today: the days before keep the block as it was', async () => {
  const {work} = await seedWeek(userId);
  await show({ruleId: work}, 'Change time block');
  expect(screen.getByText('The change counts from today. The days before today stay as they were.')).toBeTruthy();
  await pick('Ends, 18:00', '17:00');
  const sheet = jest.spyOn(SheetManager, 'show').mockImplementation(async (_id, options) => {
    (options?.payload as {onSelect: (color: string) => void}).onSelect('#3D9960');
  });
  await press('Pick a colour');
  expect(sheet).toHaveBeenCalledWith('color-picker-sheet', expect.anything());
  await press('Save');
  await left();
  const lines = (await getBlockRules(userId)).filter(rule => rule.title === 'Work');
  expect(lines.sort((a, b) => a.fromDay.localeCompare(b.fromDay))).toEqual([
    expect.objectContaining({endMinute: 1080, untilDay: '2026-11-05', color: '#4588BB'}),
    expect.objectContaining({endMinute: 1020, fromDay: TODAY, untilDay: null, color: '#3D9960'}),
  ]);
});

it('Remove asks first, then ends it from today on', async () => {
  const {lunch} = await seedWeek(userId);
  await show({ruleId: lunch}, 'Change time block');
  answerNextDialog(false);
  await press('Remove from the week');
  expect(goBack).not.toHaveBeenCalled();
  await press('Remove from the week');
  await left();
  expect(dialogsSaid()).toEqual(
    Array(2).fill('warning: Remove Lunch from your week? It is gone from today on. The days before today keep it.'),
  );
  expect((await getBlockRules(userId)).find(rule => rule.id === lunch)?.untilDay).toBe('2026-11-05');
});
