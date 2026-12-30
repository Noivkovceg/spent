/**
 * The Time report (Spent, stage 1): how much, on which days, on what, at which hours and what it cost,
 * for a week or a month. The sums are domain/timeReport's; here is what the page says of them. Real
 * LokiJS database, the app's own English, noon on Friday 6 Nov 2026 (the week starts on Sunday 1 Nov).
 */
import React from 'react';
import {act, fireEvent, screen, within} from '@testing-library/react-native';
import {store} from '../../../../../src/store/store';
import {fetchCategories} from '../../../../../src/store/slices/categoryDataSlice';
import en from '../../../../../src/i18n/locales/en.json';
import {TimeReportBody} from '../../../../../src/features/time/screens/TimeReportBody';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import * as services from '../../../../harness/services';
import {renderInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

const english = (namespace: 'time' | 'timeReport') =>
  Object.fromEntries(Object.entries(en[namespace]).map(([key, text]) => [`${namespace}.${key}`, text]));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

let seed: AccountsSeed;
let work: string;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-06', '12:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations({
    ...english('time'),
    ...english('timeReport'),
    'timeReport.times': en.timeReport.times_other, // the mock has no plurals
  });
  seed = await seedAccounts();
  work = await services.createCategory('Work', seed.userId, 'briefcase', '#336699', 'expense');
  await store.dispatch(fetchCategories());
});
afterEach(() => {
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const did = (day: string, title: string, from: string, to: string, categoryId: string | null = null) =>
  createTimeEntry(seed.userId, {title, categoryId, startAt: at(day, from), endAt: at(day, to)});
const total = () => within(screen.getByTestId('time-report-total'));
const show = async (figure: string) => {
  await renderInApp(<TimeReportBody renderHeader={() => null} />);
  expect(await total().findByText(figure)).toBeTruthy();
};
const press = (name: string) => fireEvent.press(screen.getByRole('button', {name}));

const seedTwoWeeks = async () => {
  await did('2026-10-26', 'Report', '09:00', '11:00', work);
  await did('2026-11-02', 'Report', '09:00', '11:00', work);
  await did('2026-11-03', 'report', '09:00', '10:00', work);
  await did('2026-11-05', 'Lunch', '13:00', '13:30', seed.snacks);
  await did('2026-11-05', '', '20:00', '20:15');
  const lunch = await did('2026-11-06', 'Lunch', '11:00', '11:30', seed.snacks);
  await services.createExpense(seed.userId, 'Soup', 250, '', seed.snacks, '2026-11-06T11:10:00', {timeEntryId: lunch});
};

it("this week: the total beside last week's, the categories and activities with their money, the busy hours", async () => {
  await seedTwoWeeks();
  await show('4 h 15 min');
  expect(screen.getByRole('header', {name: 'This week'})).toBeTruthy();
  expect(total().getByText('43 min a day')).toBeTruthy(); // 4 h 15 min over six days so far
  expect(total().getByText('2 h 15 min more than the week before')).toBeTruthy();

  const categories = screen.getAllByLabelText(/^(Work|Snacks|No category), \d/);
  expect(categories.map(row => row.props['accessibilityLabel'])).toEqual([
    'Work, 3 h, before: 2 h',
    'Snacks, 1 h, ₹250 spent',
    'No category, 15 min',
  ]);
  // Its two spellings are one activity, under the words it was last given.
  expect(screen.getByLabelText('report, 2 times · 1 h 30 min each time, 3 h')).toBeTruthy();
  expect(screen.getByLabelText('Lunch, 2 times · 30 min each time, 1 h')).toBeTruthy();
  expect(screen.getByLabelText(/^No name yet, /)).toBeTruthy();
  // 9 to 10 holds 2 h, 10 to 11 holds 1 h, 11 to 12 half an hour of lunch.
  expect(screen.getByText('Mostly around 09:00 – 12:00')).toBeTruthy();
  expect(screen.getByText('₹250 in all')).toBeTruthy();
});

it('a tap on a day says its time in the heading; a second tap goes back to the whole week', async () => {
  await seedTwoWeeks();
  await show('4 h 15 min');
  expect(screen.getByRole('header', {name: 'Day by day'})).toBeTruthy();
  await press('Monday, November 2: 2 h');
  expect(screen.getByRole('header', {name: 'Mon, Nov 2'})).toBeTruthy();
  expect(screen.getByRole('button', {name: 'Monday, November 2: 2 h', selected: true})).toBeTruthy();
  await press('Monday, November 2: 2 h');
  expect(screen.getByRole('header', {name: 'Day by day'})).toBeTruthy();
});

it('steps back to earlier weeks, with the empty state where nothing was recorded, and never past this one', async () => {
  await seedTwoWeeks();
  await show('4 h 15 min');
  await press('Later, not available yet');
  expect(screen.getByRole('header', {name: 'This week'})).toBeTruthy();
  await press('Earlier');
  expect(screen.getByRole('header', {name: 'Last week'})).toBeTruthy();
  expect(await total().findByText('2 h')).toBeTruthy();
  expect(screen.queryByText(/than the week before/)).toBeNull(); // nothing to compare it with
  await press('Earlier');
  expect(screen.getByRole('header', {name: 'Oct 18 – Oct 24'})).toBeTruthy();
  expect(await screen.findByText('No time recorded here')).toBeTruthy();
  expect(screen.queryByText('By category')).toBeNull();
  await press('Later');
  await press('This week'); // the way back in one tap
  expect(await total().findByText('4 h 15 min')).toBeTruthy();
  expect(screen.queryByTestId('go-now')).toBeNull();
});

it('the month holds the whole month, beside as many days of the one before', async () => {
  await seedTwoWeeks();
  await did('2026-10-02', 'Report', '09:00', '14:15', work);
  await show('4 h 15 min');
  await fireEvent.press(screen.getByRole('radio', {name: 'Month'}));
  expect(screen.getByRole('header', {name: 'November 2026'})).toBeTruthy();
  expect(await total().findByText('1 h less than the month before')).toBeTruthy();
  expect(total().getByText('4 h 15 min')).toBeTruthy();
  // Thirty bars: only the first day and every fifth are named, and each is still said in full.
  expect(screen.getAllByText(/^\d{1,2}$/).map(node => node.props['children'])).toEqual([
    // Times started, and days with some.
    '5',
    '4',
    '1',
    '5',
    '10',
    '15',
    '20',
    '25',
    '30',
  ]);
  expect(screen.getByRole('button', {name: 'Tuesday, November 3: 1 h'})).toBeTruthy();
});

it('shows six activities, and the rest on Show all', async () => {
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
    await did('2026-11-04', `Thing ${n}`, `0${n}:00`, `0${n}:${10 + n}`);
  }
  await show('1 h 56 min');
  const things = () => screen.getAllByText(/^Thing \d$/).map(node => node.props['children']);
  expect(things()).toEqual(['Thing 8', 'Thing 7', 'Thing 6', 'Thing 5', 'Thing 4', 'Thing 3']);
  await press('Show all 8');
  expect(things()).toHaveLength(8);
  await press('Show fewer');
  expect(things()).toHaveLength(6);
});

it('says so when two things at once make the parts more than the whole', async () => {
  await did('2026-11-06', 'Work', '09:00', '11:00', work);
  await show('2 h');
  expect(screen.queryByText(/going on at once/)).toBeNull();
  await act(async () => {
    await did('2026-11-06', 'Call', '10:00', '10:30');
  });
  expect(
    await screen.findByText('Together these make 2 h 30 min: for 30 min two things were going on at once.'),
  ).toBeTruthy();
  expect(total().getByText('2 h')).toBeTruthy();
});

it('a category and an activity open their own page, on the same week', async () => {
  await seedTwoWeeks();
  await show('4 h 15 min');
  await fireEvent.press(screen.getByRole('button', {name: /^Work, 3 h/}));
  await fireEvent.press(screen.getByRole('button', {name: /^report, 2 times/}));
  expect(jest.mocked(navigate).mock.calls).toEqual([
    ['TimeDetailScreen', {of: 'category', key: work, length: 'week', back: 0}],
    ['TimeDetailScreen', {of: 'activity', key: 'report', title: 'report', length: 'week', back: 0}],
  ]);
});

it('follows what is recorded while it is open', async () => {
  await show('0 min');
  expect(await screen.findByText('No time recorded here')).toBeTruthy();
  await act(async () => {
    await did('2026-11-06', 'Walk', '08:00', '08:40');
  });
  expect(await total().findByText('40 min')).toBeTruthy();
  expect(screen.queryByText('No time recorded here')).toBeNull();
});

it('every figure opens what is behind it: the total, a tile, an hour, a square of the week, the money', async () => {
  await seedTwoWeeks();
  await show('4 h 15 min');
  const at0 = {length: 'week', back: 0};
  await fireEvent.press(screen.getByRole('button', {name: /^Time recorded, 4 h 15 min/}));
  expect(navigate).toHaveBeenLastCalledWith('TimeDetailScreen', {of: 'all', key: '', ...at0});
  await press('Longest in one go, 2 h');
  expect(navigate).toHaveBeenLastCalledWith('FigureScreen', {figure: 'longest', ...at0});
  await fireEvent.press(screen.getByRole('button', {name: /^09:00 – 10:00: /}));
  await fireEvent.press(screen.getByTestId('open-hour'));
  expect(navigate).toHaveBeenLastCalledWith('TimeDetailScreen', {of: 'all', key: '', ...at0, when: '-9'});
  await fireEvent.press(screen.getByTestId('open-paid'));
  expect(navigate).toHaveBeenLastCalledWith('MoneyDetailScreen', {of: 'during', key: '*', yearMonth: '2026-11'});
});
