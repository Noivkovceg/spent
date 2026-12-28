/**
 * "Taxi" (Spent): each ride, what they came to this month and the one before, the time they took. Real
 * LokiJS database, the app's own English, noon on Friday 6 Nov 2026.
 */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import en from '../../../../../src/i18n/locales/en.json';
import {SearchScreen} from '../../../../../src/features/search/screens/SearchScreen';
import {createExpense} from '../../../../../src/data/services/expenseService';
import {createRefund} from '../../../../../src/data/services/refundService';
import {createTask} from '../../../../../src/data/services/taskService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.setTimeout(30_000);

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

let seed: AccountsSeed;
let ride: string;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-06', '12:00'), advanceTimers: true});
  jest.mocked(navigate).mockClear();
  setMockTranslations(
    Object.fromEntries(
      Object.entries({...en.search, times: en.search.times_other}).map(([key, text]) => [`search.${key}`, text]),
    ),
  );
  seed = await seedAccounts();
  const paid = (amount: number, day: string) =>
    createExpense(seed.userId, 'Taxi', amount, '', seed.snacks, `${day}T10:00:00`);
  await paid(400, '2026-10-10');
  ride = await paid(60, '2026-11-02');
  await paid(80, '2026-11-04');
  await createRefund(ride, {amount: 10, date: '2026-11-03', note: ''});
  await createTimeEntry(seed.userId, {
    title: 'taxi home',
    startAt: at('2026-11-04', '10:00'),
    endAt: at('2026-11-04', '10:30'),
  });
  await createTask(seed.userId, {title: 'Fewer taxis', note: '', categoryId: null, plannedDay: null});
});
afterEach(() => {
  setMockTranslations({});
  jest.useRealTimers();
});

it('a word gives this month beside the last, every time it was, and opens each', async () => {
  await renderInApp(<SearchScreen />);
  // What is written often is one tap away.
  await fireEvent.press(await screen.findByRole('button', {name: 'Taxi'}));
  expect(await screen.findByLabelText('This month, ₹130 · 2 times')).toBeTruthy();
  expect(screen.getByLabelText('Last month, ₹400 · 1 times')).toBeTruthy();
  expect(screen.getByRole('header', {name: /^To do/})).toBeTruthy();
  await fireEvent.press(screen.getByTestId(`found-${ride}`));
  expect(navigate).toHaveBeenCalledWith('UpdateTransactionScreen', {expenseId: ride});
});

it('says so when nothing has the word', async () => {
  await renderInApp(<SearchScreen />);
  await screen.findByRole('button', {name: 'Taxi'});
  await fireEvent.changeText(screen.getByPlaceholderText(en.search.placeholder), 'plane');
  expect(await screen.findByText('Nothing with "plane" yet.')).toBeTruthy();
});
