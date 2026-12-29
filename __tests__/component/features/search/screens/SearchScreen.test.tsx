/**
 * "Taxi" (Spent): each ride, what they came to this month and the one before, the time they took. Real
 * LokiJS database, the app's own English, noon on Friday 6 Nov 2026.
 */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import en from '../../../../../src/i18n/locales/en.json';
import {SearchScreen} from '../../../../../src/features/search/screens/SearchScreen';
import {createBlock, createBlockRule} from '../../../../../src/data/services/blockService';
import {createDiaryEntry} from '../../../../../src/data/services/diaryService';
import {createExpense} from '../../../../../src/data/services/expenseService';
import {createHabit, setHabitEntry} from '../../../../../src/data/services/habitService';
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

it('finds what happened and what was written, each opening its own page, and one kind at a time', async () => {
  const {userId} = seed;
  const plain = {categoryId: null, color: '#557733'};
  const line = await createBlockRule(
    userId,
    {...plain, title: 'Taxi course', days: 4, startMinute: 540, endMinute: 600},
    '2026-10-01',
  );
  const block = await createBlock(userId, {
    ...plain,
    title: 'Taxi to the airport',
    day: '2025-08-14',
    startAt: at('2025-08-14', '05:00'),
    endAt: at('2025-08-14', '06:00'),
  });
  const entry = await createDiaryEntry(userId, {day: '2026-11-03', body: 'A long day\nThe taxi never came'});
  const habit = await createHabit(userId, {title: 'Walk', color: ''});
  await setHabitEntry(habit, '2026-11-01', {state: 'done', value: 1, note: 'No taxi today'});
  await renderInApp(<SearchScreen />);
  await fireEvent.press(await screen.findByRole('button', {name: 'Taxi'}));

  // An event of another year says which; the diary shows the words around the one typed.
  await fireEvent.press(await screen.findByText('Aug 14, 2025'));
  expect(navigate).toHaveBeenLastCalledWith('BlockScreen', {day: '2025-08-14', blockId: block});
  await fireEvent.press(screen.getByText('In your week'));
  expect(navigate).toHaveBeenLastCalledWith('BlockRuleScreen', {ruleId: line});
  await fireEvent.press(screen.getByText('Tue, Nov 3 · The taxi never came'));
  expect(navigate).toHaveBeenLastCalledWith('DiaryEntryScreen', {entryId: entry});
  await fireEvent.press(screen.getByText('Sun, Nov 1 · No taxi today'));
  expect(navigate).toHaveBeenLastCalledWith('HabitScreen', {habitId: habit});

  await fireEvent.press(screen.getByRole('radio', {name: 'Diary'}));
  expect(screen.getByTestId(`found-${entry}`)).toBeTruthy();
  expect(screen.queryByTestId(`found-${ride}`)).toBeNull();
  // A word the diary does not have brings the others back.
  await fireEvent.changeText(screen.getByPlaceholderText(en.search.placeholder), 'fewer');
  expect(await screen.findByText('Fewer taxis')).toBeTruthy();
});
