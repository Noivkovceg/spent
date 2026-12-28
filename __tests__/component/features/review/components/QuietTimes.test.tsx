/**
 * Habits put to the quiet times of a week (Spent, stage 4): one tap sets the reminder, another puts the
 * suggestion away for good, and both can be undone. Real LokiJS database and the app's own English,
 * on Mon 30 November 2026.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {QuietTimes} from '../../../../../src/features/review/components/QuietTimes';
import * as habitService from '../../../../../src/data/services/habitService';
import {createTimeEntry, getEntriesIn, updateTimeEntry} from '../../../../../src/data/services/timeService';
import {shiftIsoDay} from '../../../../../src/domain/dates';
import {daySpan} from '../../../../../src/domain/time';
import {weekdayOf} from '../../../../../src/domain/weekdays';
import {quietTimesDismissedPreference} from '../../../../../src/platform/quietTimesPreference';
import {rerunProducers} from '../../../../../src/pro/producers';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

const {createHabit, getHabits} = habitService;

const mockAsk = jest.fn(async () => undefined);
jest.mock('../../../../../src/ui/hooks/useAskForReminders', () => ({useAskForReminders: () => mockAsk}));
jest.mock('../../../../../src/pro/producers', () => ({rerunProducers: jest.fn(async () => undefined)}));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(60_000);

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const settle = () => act(() => jest.advanceTimersByTimeAsync(300));
const TODAY = '2026-11-30';
const WEDNESDAY = 8;

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at(TODAY, '09:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  quietTimesDismissedPreference.set(null);
  mockAsk.mockClear();
  jest.mocked(rerunProducers).mockClear();
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  jest.useRealTimers();
});

/** Days full from 7 to 22, but for Wednesdays from 19:00 to 20:30. */
const recordWeeks = async (days: number) => {
  for (let back = 1; back <= days; back++) {
    const day = shiftIsoDay(TODAY, -back);
    const add = (from: string, to: string) =>
      createTimeEntry(seed.userId, {title: 'Busy', startAt: at(day, from), endAt: at(day, to)}, at(TODAY, '09:00'));
    if (weekdayOf(day) === 3) {
      await add('07:00', '19:00');
      await add('20:30', '22:00');
    } else {
      await add('07:00', '22:00');
    }
  }
};
const show = async () => {
  await renderInApp(<QuietTimes />);
  await settle();
};
const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', {name}));
  await settle();
};
const reminder = async () =>
  (await getHabits(seed.userId)).map(({title, reminderMinute, reminderDays}) => [
    title,
    reminderMinute,
    reminderDays,
  ])[0];

it('a habit for a time that is usually free: one tap reminds of it, Undo takes that back', async () => {
  await recordWeeks(28);
  await createHabit(seed.userId, {title: 'Read', color: '#112233', takesMinutes: 20});
  const [, , days] = (await reminder()) ?? [];
  await show();
  expect(screen.getByRole('header', {name: 'Quiet times in your week'})).toBeOnTheScreen();
  expect(screen.getByText('Read, 20 min')).toBeOnTheScreen();
  expect(screen.getByText('Wednesday, 19:00 to 20:30: usually free')).toBeOnTheScreen();
  await press('Remind me at 19:00');
  expect(await reminder()).toEqual(['Read', 19 * 60, WEDNESDAY]);
  expect(rerunProducers).toHaveBeenCalledTimes(1);
  expect(mockAsk).toHaveBeenCalled();
  expect(screen.queryByText('Read, 20 min')).toBeNull();
  expect(screen.getByText('Read now has a reminder at 19:00')).toBeOnTheScreen();
  await press('Undo for Read');
  expect(await reminder()).toEqual(['Read', null, days]);
  expect(rerunProducers).toHaveBeenCalledTimes(2);
  expect(screen.getByText('Read, 20 min')).toBeOnTheScreen();
});

it('one put away stays away, unless it is undone at once', async () => {
  await recordWeeks(28);
  await createHabit(seed.userId, {title: 'Read', color: '#112233'});
  await show();
  await press('Not this one');
  expect(screen.queryByText('Read')).toBeNull();
  expect(screen.getByText('Read will not be suggested at this time again')).toBeOnTheScreen();
  await press('Undo for Read');
  expect(screen.getByText('Read')).toBeOnTheScreen();
  await press('Not this one');
  await screen.unmount();
  await show();
  expect(screen.queryByText('Read')).toBeNull();
});

it('with several quiet times one is asked about at a time, the next after an answer', async () => {
  await recordWeeks(28);
  // Two hours of every Friday are free as well.
  for (let back = 3; back <= 24; back += 7) {
    const day = shiftIsoDay(TODAY, -back);
    const [full] = (await getEntriesIn(seed.userId, daySpan(day))).filter(entry => entry.startAt === at(day, '07:00'));
    await updateTimeEntry(full?.id ?? '', {endAt: at(day, '20:00')});
  }
  await createHabit(seed.userId, {title: 'Read', color: '#112233'});
  await createHabit(seed.userId, {title: 'Stretch', color: '#332211'});
  await show();
  expect(screen.getByText('Friday, 20:00 to 22:00: usually free')).toBeOnTheScreen();
  expect(screen.queryByText('Stretch')).toBeNull();
  await press('Not this one');
  expect(screen.getAllByRole('button', {name: 'Not this one'})).toHaveLength(1);
  expect(screen.queryByText('Read')).toBeNull();
  expect(screen.getByText('Stretch')).toBeOnTheScreen();
});

it('says nothing without a habit, or before two weeks of records', async () => {
  await recordWeeks(12);
  await show();
  expect(screen.queryByRole('header')).toBeNull();
  await screen.unmount();
  await createHabit(seed.userId, {title: 'Read', color: '#112233'});
  await show();
  expect(screen.queryByRole('header')).toBeNull();
});

it('a reminder that could not be saved is said, and the suggestion stays', async () => {
  await recordWeeks(28);
  await createHabit(seed.userId, {title: 'Read', color: '#112233'});
  await show();
  jest.spyOn(habitService, 'updateHabit').mockRejectedValueOnce(new Error('disk full'));
  await press('Remind me at 19:00');
  expect(
    screen.getByText("This couldn't be saved. The cause is recorded in Settings → Diagnostics."),
  ).toBeOnTheScreen();
  expect(mockAsk).not.toHaveBeenCalled();
  expect(await reminder()).toEqual(['Read', null, 127]);
});
