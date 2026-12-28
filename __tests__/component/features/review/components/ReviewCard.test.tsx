/**
 * The month's goals and the review on Today (Spent, stage 4): nothing when there is nothing, the goals
 * in a line each while the month runs, and an invitation around its end. Real LokiJS database and the
 * app's own English, on invented months.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {ReviewCard} from '../../../../../src/features/review/components/ReviewCard';
import * as goalService from '../../../../../src/data/services/goalService';
import type {IsoDay} from '../../../../../src/domain/types';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';
import {createExpense} from '../../../../harness/services';

const {createMonthGoal, getMonthGoals, updateMonthReview} = goalService;

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(60_000);

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const settle = () => act(() => jest.advanceTimersByTimeAsync(300));

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-19', '09:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  resetDialogs();
  jest.mocked(navigate).mockClear();
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  jest.useRealTimers();
});

const showOn = async (today: IsoDay, day = today) => {
  jest.setSystemTime(at(today, '09:00'));
  await renderInApp(<ReviewCard day={day} />);
  await settle();
};
const pay = async (title: string, count: number, month = '2026-11') => {
  for (let i = 1; i <= count; i++) {
    await createExpense(seed.userId, title, 7, '', seed.snacks, `${month}-${String(i).padStart(2, '0')}T08:40:00`);
  }
};
const goal = (title: string, over: Partial<goalService.MonthGoalFields> = {}, month = '2026-11') =>
  createMonthGoal(seed.userId, month, {
    kind: 'count',
    direction: 'atMost',
    title,
    categoryId: null,
    habitId: null,
    target: 8,
    baseline: 14,
    ...over,
  });

it('shows nothing without goals, and no invitation in the middle of a month', async () => {
  await pay('Taxi', 10);
  await showOn('2026-11-19');
  expect(screen.queryByRole('header')).toBeNull();
  expect(screen.queryByTestId('review-invitation')).toBeNull();
});

it('while a month runs: each goal in a line, how long is left, and the review on a tap', async () => {
  await pay('Taxi', 5);
  await goal('Taxi');
  await goal('Coffee', {kind: 'money', target: 30});
  await goal('Lunch', {direction: 'atLeast', target: 20});
  await showOn('2026-11-19');
  expect(screen.getByRole('header', {name: /^Goals for November/})).toBeOnTheScreen();
  expect(screen.getByText('12 days left')).toBeOnTheScreen();
  expect(screen.getByLabelText('Taxi: at most 8 times, 5 of 8, On pace')).toBeOnTheScreen();
  expect(screen.getByLabelText('Coffee: at most ₹30, ₹0 of ₹30, On pace')).toBeOnTheScreen();
  // Only what is off its pace says so.
  expect(screen.queryByText('On pace')).toBeNull();
  expect(screen.getByText('Behind the pace')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText(/^Taxi/));
  expect(navigate).toHaveBeenLastCalledWith('MonthReviewScreen', {month: '2026-10'});
});

it('more than four are a tap away, and own words are ticked off here', async () => {
  await goal('Cook at home', {kind: 'words', target: 0, baseline: 0});
  for (const title of ['Taxi', 'Coffee', 'Snacks', 'Cinema', 'Books']) {
    await goal(title);
  }
  await showOn('2026-11-19');
  expect(screen.queryByText('Cinema')).toBeNull();
  await fireEvent.press(screen.getByText('and 2 more'));
  expect(navigate).toHaveBeenLastCalledWith('MonthReviewScreen', {month: '2026-10'});
  const tick = async (label: string) => {
    await fireEvent.press(screen.getByRole('checkbox', {name: label}));
    await settle();
  };
  await tick('Mark “Cook at home” as done');
  expect((await getMonthGoals(seed.userId, '2026-11'))[0]?.doneAt).not.toBeNull();
  jest.spyOn(goalService, 'setMonthGoalDone').mockRejectedValueOnce(new Error('disk full'));
  await tick('Mark “Cook at home” as not done');
  expect(dialogsSaid()).toHaveLength(1);
});

it('only on today’s page: another day has no goals of its own', async () => {
  await goal('Taxi');
  await showOn('2026-11-19', '2026-11-18');
  expect(screen.queryByText('Taxi')).toBeNull();
});

describe('the invitation', () => {
  const invitation = () => screen.queryByTestId('review-invitation');

  it('comes with the last two days of a month worth looking back on', async () => {
    await pay('Taxi', 10);
    await showOn('2026-11-28');
    expect(invitation()).toBeNull();
    await screen.unmount();
    await showOn('2026-11-29');
    expect(screen.getByText('Look back on November')).toBeOnTheScreen();
    expect(
      screen.getByText('See where your money and time went, and choose what to change in December.'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', {name: 'Start the review'}));
    expect(navigate).toHaveBeenLastCalledWith('MonthReviewScreen', {month: '2026-11'});
  });

  it('stays for the first week of the next, goes on where one stopped, and leaves once finished', async () => {
    await pay('Taxi', 10);
    await updateMonthReview(seed.userId, '2026-11', {wentWell: 'Quiet evenings'});
    await showOn('2026-12-07');
    await fireEvent.press(screen.getByRole('button', {name: 'Go on with the review'}));
    expect(navigate).toHaveBeenLastCalledWith('MonthReviewScreen', {month: '2026-11'});
    await act(async () => {
      await updateMonthReview(seed.userId, '2026-11', {finishedAt: at('2026-12-07', '09:00')});
    });
    await settle();
    expect(invitation()).toBeNull();
    await screen.unmount();
    await updateMonthReview(seed.userId, '2026-11', {finishedAt: null});
    await showOn('2026-12-08');
    expect(invitation()).toBeNull();
  });

  it('leaves no room for the look back on a week; once it is finished, that comes', async () => {
    await pay('Taxi', 10);
    // Sunday, the first day of a week and the last but one of the month.
    await showOn('2026-11-29');
    expect(invitation()).toBeOnTheScreen();
    expect(screen.queryByTestId('week-look-back')).toBeNull();
    await createExpense(seed.userId, 'Lunch', 12, '', seed.snacks, '2026-11-24T12:00:00');
    await act(async () => {
      await updateMonthReview(seed.userId, '2026-11', {finishedAt: at('2026-11-29', '09:00')});
    });
    await settle();
    expect(invitation()).toBeNull();
    expect(screen.getByTestId('week-look-back')).toBeOnTheScreen();
  });

  it('does not come for a month with hardly anything in it', async () => {
    await pay('Taxi', 1);
    await showOn('2026-12-01');
    expect(invitation()).toBeNull();
  });
});
