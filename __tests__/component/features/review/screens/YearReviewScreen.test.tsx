/**
 * The year in review (Spent) on invented records: what it says of a year that is over and of one still
 * running, and where its rows lead. Real LokiJS database and the app's own English, on 2 January 2027.
 */
import React from 'react';
import {act, fireEvent, screen, within} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {YearReviewScreen} from '../../../../../src/features/review/screens/YearReviewScreen';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';
import {createCategory, createExpense} from '../../../../harness/services';

let mockParams: {year?: number} | undefined;
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
}));

jest.setTimeout(60_000);

const settle = () => act(() => jest.advanceTimersByTimeAsync(400));
let largest = '';
beforeEach(async () => {
  jest.useFakeTimers({now: new Date(2027, 0, 2, 12), advanceTimers: true});
  jest.mocked(navigate).mockClear();
  const {userId} = await seedAccounts();
  const food = await createCategory('Groceries', userId, 'pizza', '#AA5500', 'expense');
  await createExpense(userId, 'Bread', 100, '', food, '2025-01-10T10:00:00');
  await createExpense(userId, 'Bread', 150, '', food, '2026-01-10T10:00:00');
  await createExpense(userId, 'Bread', 50, '', food, '2026-02-10T10:00:00');
  largest = await createExpense(userId, 'Party', 400, '', food, '2026-03-10T10:00:00');
  await createTimeEntry(userId, {
    title: 'Study',
    startAt: new Date(2026, 4, 5, 9).getTime(),
    endAt: new Date(2026, 4, 5, 12).getTime(),
  });
});
afterEach(() => jest.useRealTimers());

const show = async (year?: number) => {
  mockParams = year === undefined ? undefined : {year};
  await renderInApp(<YearReviewScreen />);
  await settle();
};

it('tells a year that is over, and its rows open what is behind them', async () => {
  await show(2026);
  const money = within(screen.getByTestId('year-money'));
  expect(money.getByText(/600/)).toBeOnTheScreen();
  expect(money.getByText(/500 more than the year before$/)).toBeOnTheScreen();
  expect(screen.getAllByText('3 h')).toHaveLength(2);
  await fireEvent.press(screen.getByTestId('month-most'));
  expect(navigate).toHaveBeenLastCalledWith('MonthReviewScreen', {month: '2026-03'});
  await fireEvent.press(screen.getByTestId('month-least'));
  expect(navigate).toHaveBeenLastCalledWith('MonthReviewScreen', {month: '2026-02'});
  await fireEvent.press(screen.getByTestId('largest'));
  expect(navigate).toHaveBeenLastCalledWith('UpdateTransactionScreen', {expenseId: largest});
});

it('opens on this year, which has nothing yet, and steps back to the last one and no further than the first', async () => {
  await show();
  expect(screen.getByText('Nothing was written down in 2027.')).toBeOnTheScreen();
  const back = async () => {
    await fireEvent.press(screen.getByRole('button', {name: /previous/i}));
    await settle();
  };
  await back();
  expect(screen.getAllByText('3 h')).toHaveLength(2);
  await back();
  await back();
  expect(screen.getByText('2025')).toBeOnTheScreen();
});
