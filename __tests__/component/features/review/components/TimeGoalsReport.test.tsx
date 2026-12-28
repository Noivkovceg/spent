/**
 * The weekly time goals on Stats (Spent, stage 4): one week with what is left and whether the pace is
 * enough, a month week by week, and the way to the review. Real LokiJS database and the app's own
 * English, on Fri 13 November 2026 at noon.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {TimeGoalsReport} from '../../../../../src/features/review/components/TimeGoalsReport';
import {createTimeGoal} from '../../../../../src/data/services/goalService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {periodFor, type Period} from '../../../../../src/domain/period';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {weekStartPreference} from '../../../../../src/platform/weekStart';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(60_000);

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const settle = () => act(() => jest.advanceTimersByTimeAsync(300));
const WEEK: Period = {start: '2026-11-09', next: '2026-11-16'};

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-13', '12:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  weekStartPreference.set('monday');
  jest.mocked(navigate).mockClear();
  seed = await seedAccounts();
});
afterEach(() => {
  resetLocalizeMock();
  jest.useRealTimers();
});

const timed = (title: string, day: string, hours: number) =>
  createTimeEntry(
    seed.userId,
    {title, startAt: at(day, '08:00'), endAt: at(day, '08:00') + hours * 3_600_000},
    at('2026-11-13', '12:00'),
  );
const show = async (period: Period) => {
  await renderInApp(<TimeGoalsReport period={period} />);
  await settle();
};

it('with no goal it says what they are for, and opens a new one', async () => {
  await show(WEEK);
  await fireEvent.press(
    screen.getByRole('button', {
      name: 'Add a time goal, Choose how much time a week something should get, or take at most.',
    }),
  );
  expect(navigate).toHaveBeenLastCalledWith('TimeGoalScreen', {});
});

it('a week: how much, what is left, and whether the pace is enough', async () => {
  const study = await createTimeGoal(seed.userId, {title: 'Study', categoryId: null, kind: 'atLeast', minutes: 600});
  await createTimeGoal(seed.userId, {title: 'Social media', categoryId: null, kind: 'atMost', minutes: 300});
  await timed('Study', '2026-11-10', 3);
  await timed('Social media', '2026-11-10', 1);
  await show(WEEK);
  expect(screen.getByLabelText('Study, At least 10 h a week, 3 h, 7 h to go, Behind the pace')).toBeOnTheScreen();
  expect(screen.getByLabelText('Social media, At most 5 h a week, 1 h, 4 h left, On pace')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText(/^Study/));
  expect(navigate).toHaveBeenLastCalledWith('TimeGoalScreen', {goalId: study});
});

it('a week that is over says how it turned out, and no more what was left', async () => {
  await createTimeGoal(seed.userId, {title: '', categoryId: seed.snacks, kind: 'atMost', minutes: 300});
  await show({start: '2026-11-02', next: '2026-11-09'});
  expect(screen.getByLabelText('Snacks, At most 5 h a week, 0 min, Kept')).toBeOnTheScreen();
});

it('a month: its weeks side by side, the one that runs not counted', async () => {
  await createTimeGoal(seed.userId, {title: 'Study', categoryId: null, kind: 'atLeast', minutes: 120});
  await timed('Study', '2026-10-27', 3);
  await timed('Study', '2026-11-03', 1);
  await timed('Study', '2026-11-10', 1);
  await show(periodFor('2026-11'));
  // 1 November is a Sunday: its week began on 26 October.
  expect(screen.getAllByTestId(/^week-/)).toHaveLength(3);
  expect(screen.getByText('Kept in 1 of 2 weeks')).toBeOnTheScreen();
  expect(screen.getByRole('button', {name: /^Study/})).toHaveAccessibleName(
    'Study, At least 2 h a week, Kept in 1 of 2 weeks, Oct 26 to Nov 1: 3 h, Kept, Nov 2 to Nov 8: 1 h, Not kept, ' +
      'Nov 9 to Nov 15: 1 h, still going',
  );
});

it('looks back on the month shown, or on the last one that is over', async () => {
  await show(periodFor('2026-09'));
  await fireEvent.press(screen.getByRole('button', {name: 'Look back on September'}));
  expect(navigate).toHaveBeenLastCalledWith('MonthReviewScreen', {month: '2026-09'});
  await screen.unmount();
  await show(WEEK);
  await fireEvent.press(screen.getByRole('button', {name: 'Look back on October'}));
  expect(navigate).toHaveBeenLastCalledWith('MonthReviewScreen', {month: '2026-10'});
});
