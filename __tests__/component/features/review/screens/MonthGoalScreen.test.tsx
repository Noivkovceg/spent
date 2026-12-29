/**
 * A goal for a month (Spent, stage 4): opened from what the review found it is filled in and says what
 * it would save; a new one offers what there was most of. Money, times, time, a habit or own words.
 * Real LokiJS database and the app's own English, on the morning of Wed 2 December 2026.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {MonthGoalScreen} from '../../../../../src/features/review/screens/MonthGoalScreen';
import * as goalService from '../../../../../src/data/services/goalService';
import {goBack} from '../../../../../src/platform/navigationUtils';
import type {HomeStackParamList} from '../../../../../src/navigation/types';
import {answerNextDialog, dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {seedReviewMonths, type ReviewSeed} from '../../../../harness/reviewSeed';
import {renderInApp} from '../../../../harness/render';
import * as services from '../../../../harness/services';

const {createMonthGoal, createTimeGoal, getMonthGoals} = goalService;

let mockParams: HomeStackParamList['MonthGoalScreen'];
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
let months: ReviewSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-12-02', '09:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  resetDialogs();
  jest.mocked(goBack).mockClear();
  seed = await seedAccounts();
  months = await seedReviewMonths(seed);
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  jest.useRealTimers();
});

const show = async (params: Partial<HomeStackParamList['MonthGoalScreen']> = {}) => {
  mockParams = {month: '2026-12', ...params};
  await renderInApp(<MonthGoalScreen />);
  await settle();
};
const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', {name}));
  await settle();
};
const choose = async (name: string) => {
  await fireEvent.press(screen.getByRole('radio', {name}));
  await settle();
};
const target = () => screen.getByTestId('goal-target').props['accessibilityValue'];
const step = async (actionName: 'increment' | 'decrement') => {
  await fireEvent(screen.getByTestId('goal-target'), 'accessibilityAction', {nativeEvent: {actionName}});
  await settle();
};
const save = () => press('Set the goal');
const saved = async () => (await getMonthGoals(seed.userId, '2026-12'))[0];

it('from a finding: fewer rides than last month, what that saves, and one tap to keep it', async () => {
  await show({kind: 'count', title: 'Taxi', categoryId: months.transport, baseline: 14});
  expect(screen.getByRole('header', {name: 'New goal for December'})).toBeOnTheScreen();
  expect(screen.getByRole('radio', {name: 'Times'})).toBeChecked();
  expect(screen.getByRole('radio', {name: 'At most'})).toBeChecked();
  expect(target()).toEqual({text: '8 times'});
  expect(screen.getByText('November: 14 times, ₹98 in all.')).toBeOnTheScreen();
  expect(screen.getByText('That would save about ₹42.')).toBeOnTheScreen();
  await step('decrement');
  expect(target()).toEqual({text: '7 times'});
  expect(screen.getByText('That would save about ₹49.')).toBeOnTheScreen();
  await save();
  expect(await saved()).toMatchObject({
    kind: 'count',
    direction: 'atMost',
    title: 'Taxi',
    categoryId: months.transport,
    habitId: null,
    target: 7,
    baseline: 14,
  });
  expect(goBack).toHaveBeenCalled();
});

it('a new one offers what the money went to; the amount starts a fifth lower and can be typed', async () => {
  await show();
  expect(screen.getByRole('button', {name: 'Set the goal'})).toBeDisabled();
  await press('Groceries');
  await fireEvent.changeText(screen.getByDisplayValue('190'), '200');
  await save();
  expect(await saved()).toMatchObject({
    kind: 'money',
    title: 'Groceries',
    categoryId: seed.snacks,
    target: 200,
    baseline: 240,
  });
});

it('"Taxi" counts every taxi, and says which it found', async () => {
  for (const [title, day] of [
    ['Taxi to the market', '20'],
    ['Taxi to the office', '21'],
    ['Taxidermy', '22'],
  ] as const) {
    await services.createExpense(seed.userId, title, 25, '', months.transport, `2026-11-${day}T18:20:00`);
  }
  await show({kind: 'count', title: 'Taxi', baseline: 14});
  expect(
    screen.getByText('November: 16 times, ₹148 in all. Taxi, Taxi to the market and others like them together.'),
  ).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByPlaceholderText('Taxi, coffee, study'), 'Taxi to');
  await settle();
  expect(
    screen.getByText('November: 2 times, ₹50 in all. Taxi to the market and Taxi to the office together.'),
  ).toBeOnTheScreen();
});

it('a whole category, in money', async () => {
  await show();
  await choose('A whole category');
  await fireEvent.press(screen.getByText('Transport'));
  await settle();
  expect(screen.getByText('November: 14 times, ₹98 in all.')).toBeOnTheScreen();
  await save();
  expect(await saved()).toMatchObject({
    kind: 'money',
    title: '',
    categoryId: months.transport,
    target: 78,
    baseline: 98,
  });
});

it('time goes the way a weekly goal for it already points', async () => {
  await show({kind: 'time', title: 'Study', baseline: 1400});
  // It grew, so the page would hold it back.
  expect(screen.getByRole('radio', {name: 'At most'})).toBeChecked();
  expect(screen.getByText('November: 23 h 20 min.')).toBeOnTheScreen();
  await choose('At least');
  expect(target()).toEqual({text: '30 h'});
});

it('with a weekly goal of at least so much, the month’s goal is one of more', async () => {
  await createTimeGoal(seed.userId, {title: 'Study', categoryId: null, kind: 'atLeast', minutes: 300});
  await show({kind: 'time', title: 'Study', baseline: 1400});
  expect(screen.getByRole('radio', {name: 'At least'})).toBeChecked();
  await save();
  expect(await saved()).toMatchObject({kind: 'time', direction: 'atLeast', target: 1800, baseline: 1400});
});

it('a habit, in the share of its days', async () => {
  await show();
  await choose('A habit');
  await choose('Stretch');
  expect(screen.queryByRole('radio', {name: 'At most'})).toBeNull();
  expect(screen.getByText('November: 33% kept.')).toBeOnTheScreen();
  expect(target()).toEqual({text: '50%'});
  await step('increment');
  await save();
  expect(await saved()).toMatchObject({
    kind: 'habit',
    title: 'Stretch',
    habitId: months.stretch,
    target: 60,
    baseline: 33,
  });
});

it('own words need no figure', async () => {
  await show({kind: 'words', title: 'Spend less: Saturday'});
  const words = screen.getByPlaceholderText('Cook at home on weekdays');
  expect(words).toHaveProp('value', 'Spend less: Saturday');
  await fireEvent.changeText(words, '  ');
  expect(screen.getByRole('button', {name: 'Set the goal'})).toBeDisabled();
  await fireEvent.changeText(words, 'No shopping on Saturdays ');
  await save();
  expect(await saved()).toMatchObject({kind: 'words', title: 'No shopping on Saturdays', categoryId: null, target: 0});
});

it('something new: nothing was recorded for it, and "at least none" cannot be saved', async () => {
  await show({kind: 'count'});
  await fireEvent.changeText(screen.getByPlaceholderText('Taxi, coffee, study'), 'Swimming');
  await settle();
  expect(screen.getByText('November: nothing recorded for it.')).toBeOnTheScreen();
  expect(screen.getByRole('radio', {name: 'At least'})).toBeChecked();
  expect(target()).toEqual({text: '4 times'});
  await choose('Money');
  await fireEvent.changeText(screen.getByLabelText('The goal for the month'), '');
  expect(screen.getByRole('button', {name: 'Set the goal'})).toBeDisabled();
});

describe('one that is set', () => {
  const taxi = {
    kind: 'count',
    direction: 'atMost',
    title: 'Taxi',
    categoryId: null,
    habitId: null,
    target: 8,
    baseline: 14,
  } as const;

  it('opens as it was, and is changed', async () => {
    const goalId = await createMonthGoal(seed.userId, '2026-12', taxi);
    await show({goalId});
    expect(screen.getByRole('header', {name: 'Change the goal'})).toBeOnTheScreen();
    expect(target()).toEqual({text: '8 times'});
    await step('increment');
    await press('Save');
    expect(await saved()).toMatchObject({id: goalId, target: 9, direction: 'atMost'});
  });

  it('a money goal shows its own amount, not a new start', async () => {
    const goalId = await createMonthGoal(seed.userId, '2026-12', {...taxi, kind: 'money', target: 55, baseline: 98});
    await show({goalId});
    expect(screen.getByDisplayValue('55')).toBeOnTheScreen();
    expect(screen.getByText('That would save about ₹43.')).toBeOnTheScreen();
  });

  it('is deleted after a question', async () => {
    const goalId = await createMonthGoal(seed.userId, '2026-12', taxi);
    await show({goalId});
    answerNextDialog(false);
    await press('Delete this goal');
    expect(await saved()).toBeDefined();
    await press('Delete this goal');
    expect(dialogsSaid()).toEqual(Array(2).fill('warning: Delete this goal? What you recorded stays.'));
    expect(await saved()).toBeUndefined();
    expect(goBack).toHaveBeenCalled();
  });

  it('a save or a delete that fails is said, and the form stays', async () => {
    const goalId = await createMonthGoal(seed.userId, '2026-12', taxi);
    await show({goalId});
    jest.spyOn(goalService, 'updateMonthGoal').mockRejectedValueOnce(new Error('disk full'));
    await press('Save');
    jest.spyOn(goalService, 'deleteMonthGoal').mockRejectedValueOnce(new Error('disk full'));
    await press('Delete this goal');
    expect(dialogsSaid().filter(said => said.startsWith('error') || said.includes('Diagnostics'))).toHaveLength(2);
    expect(goBack).not.toHaveBeenCalled();
    await press('Save');
    expect(goBack).toHaveBeenCalled();
  });
});
