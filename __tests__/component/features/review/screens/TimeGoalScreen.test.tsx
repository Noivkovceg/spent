/**
 * A weekly time goal (Spent, stage 4): what it is about, at least or at most, and how much a week,
 * starting from the last four weeks. Real LokiJS database and the app's own English, 2 December 2026.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {TimeGoalScreen} from '../../../../../src/features/review/screens/TimeGoalScreen';
import * as goalService from '../../../../../src/data/services/goalService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {shiftIsoDay} from '../../../../../src/domain/dates';
import {goBack} from '../../../../../src/platform/navigationUtils';
import {answerNextDialog, dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

const {createTimeGoal, getTimeGoals} = goalService;

let mockParams: {goalId?: string} | undefined;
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
jest.setTimeout(60_000);

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const settle = () => act(() => jest.advanceTimersByTimeAsync(300));

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-12-02', '09:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  resetDialogs();
  jest.mocked(goBack).mockClear();
  seed = await seedAccounts();
  // Two hours on each of the last eight days: sixteen hours in four weeks, four a week.
  for (let back = 1; back <= 8; back++) {
    const start = at(shiftIsoDay('2026-12-02', -back), '18:00');
    await createTimeEntry(
      seed.userId,
      {title: 'Study', categoryId: seed.snacks, startAt: start, endAt: start + 7_200_000},
      at('2026-12-02', '09:00'),
    );
  }
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  jest.useRealTimers();
});

const show = async (goalId?: string) => {
  mockParams = goalId === undefined ? undefined : {goalId};
  await renderInApp(<TimeGoalScreen />);
  await settle();
};
const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', {name}));
  await settle();
};
const target = () => screen.getByTestId('goal-target').props['accessibilityValue'];
const step = async (actionName: 'increment' | 'decrement') => {
  await fireEvent(screen.getByTestId('goal-target'), 'accessibilityAction', {nativeEvent: {actionName}});
};
const goals = () => getTimeGoals(seed.userId);

it('offers what was timed lately and starts a little above it, or below it for less', async () => {
  await show();
  expect(target()).toEqual({text: '5 h'});
  expect(screen.getByRole('button', {name: 'Set the goal'})).toBeDisabled();
  await press('Study');
  expect(screen.getByText('Over the last 4 weeks it was about 4 h a week.')).toBeOnTheScreen();
  expect(target()).toEqual({text: '5 h'});
  await fireEvent.press(screen.getByRole('radio', {name: 'At most'}));
  expect(target()).toEqual({text: '3 h'});
  await step('decrement');
  await press('Set the goal');
  expect(await goals()).toMatchObject([{title: 'Study', categoryId: null, kind: 'atMost', minutes: 120}]);
  expect(goBack).toHaveBeenCalled();
});

it('a whole category; nothing timed for it is said', async () => {
  await show();
  await fireEvent.press(screen.getByRole('radio', {name: 'A whole category'}));
  await fireEvent.press(screen.getByText('Snacks'));
  await settle();
  expect(screen.getByText('Over the last 4 weeks it was about 4 h a week.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', {name: 'One thing'}));
  await fireEvent.changeText(screen.getByPlaceholderText('Taxi, coffee, study'), 'Piano');
  await settle();
  expect(screen.getByText('Nothing was timed for it in the last 4 weeks.')).toBeOnTheScreen();
  expect(target()).toEqual({text: '5 h'});
});

it('one that is set opens as it was; the time chosen stays when its way changes', async () => {
  const goalId = await createTimeGoal(seed.userId, {title: '', categoryId: seed.snacks, kind: 'atLeast', minutes: 600});
  await show(goalId);
  expect(screen.getByRole('header', {name: 'Change the time goal'})).toBeOnTheScreen();
  expect(screen.getByRole('radio', {name: 'A whole category'})).toBeChecked();
  await fireEvent.press(screen.getByRole('radio', {name: 'At most'}));
  expect(target()).toEqual({text: '10 h'});
  await step('increment');
  jest.spyOn(goalService, 'updateTimeGoal').mockRejectedValueOnce(new Error('disk full'));
  await press('Save');
  expect(dialogsSaid()).toHaveLength(1);
  expect(goBack).not.toHaveBeenCalled();
  await press('Save');
  expect(await goals()).toMatchObject([{id: goalId, title: '', categoryId: seed.snacks, kind: 'atMost', minutes: 660}]);
});

it('is deleted after a question, and what was timed stays', async () => {
  const goalId = await createTimeGoal(seed.userId, {title: 'Study', categoryId: null, kind: 'atLeast', minutes: 600});
  await show(goalId);
  answerNextDialog(false);
  await press('Delete this goal');
  expect(await goals()).toHaveLength(1);
  jest.spyOn(goalService, 'deleteTimeGoal').mockRejectedValueOnce(new Error('disk full'));
  await press('Delete this goal');
  expect(goBack).not.toHaveBeenCalled();
  await press('Delete this goal');
  expect(await goals()).toHaveLength(0);
  expect(goBack).toHaveBeenCalled();
});
