/**
 * One figure of Stats by itself (Spent): its weeks, its days, what stands out, and the way on from each.
 * The sums are domain/figures'. Real LokiJS database, the app's own English, noon on Friday 6 Nov 2026.
 */
import React from 'react';
import {fireEvent, screen, within} from '@testing-library/react-native';
import '../../../../../src/i18n';
import * as phone from '../../../../../src/data/screenTime';
import {saveScreenDays} from '../../../../../src/data/services/screenTimeService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {HOUR_MS} from '../../../../../src/domain/time';
import type {IsoDay} from '../../../../../src/domain/types';
import {whenKey} from '../../../../../src/domain/when';
import {FigureScreen} from '../../../../../src/features/time/screens/FigureScreen';
import type {HomeStackParamList} from '../../../../../src/navigation/types';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import * as services from '../../../../harness/services';
import {renderInApp} from '../../../../harness/render';

let mockParams: HomeStackParamList['FigureScreen'];
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
}));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));

jest.setTimeout(30_000);

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const used = (day: IsoDay, from: string, hours: number) => {
  const spans = [{start: at(day, from), end: at(day, from) + hours * HOUR_MS}];
  const ms = hours * HOUR_MS;
  return {day, ms, unlocks: 10, spans, apps: [{app: 'com.example.maps', name: 'Maps', ms, opens: 1, spans}]};
};

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-06', '12:00'), advanceTimers: true});
  jest.mocked(navigate).mockClear();
  jest.spyOn(phone, 'screenTimeAllowed').mockResolvedValue(false);
  jest.spyOn(phone, 'readPhoneUse').mockResolvedValue({first: 0, stretches: [], unlocks: []});
  setMockUses24HourClock(true);
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  jest.useRealTimers();
});
const total = () => within(screen.getByTestId('figure-total'));

it('payments: this week beside the last, each day, and all the spending behind it', async () => {
  for (const date of ['2026-10-27', '2026-11-02', '2026-11-02', '2026-11-04']) {
    await services.createExpense(seed.userId, 'Bread', 5, '', seed.snacks, `${date}T09:00:00`);
  }
  mockParams = {figure: 'payments', length: 'week', back: 0};
  await renderInApp(<FigureScreen />);
  expect(await total().findByText('3')).toBeTruthy();
  expect(total().getByText('before: 1')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('open-behind'));
  expect(navigate).toHaveBeenLastCalledWith('MoneyDetailScreen', {of: 'all', key: '', yearMonth: '2026-11'});

  await fireEvent.press(screen.getByRole('button', {name: 'Monday, November 2: 2'}));
  await fireEvent.press(screen.getByTestId('open-day'));
  expect(navigate).toHaveBeenLastCalledWith('TabStack', {screen: 'CalendarScreen', params: {day: '2026-11-02'}});

  // Another week by its bar, then a figure that stood beside this one.
  await fireEvent.press(screen.getByRole('button', {name: 'Oct 25 – Oct 31: 1'}));
  expect(total().getByText('1')).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', {name: 'Days with none'}));
  expect(await total().findByText('6 days')).toBeTruthy();
  expect(screen.getByRole('header', {name: 'Which days'})).toBeTruthy();
});

it('money in: every one of them, to look at or correct', async () => {
  const salary = await services.createCategory('Salary', seed.userId, 'banknote', '#336699', 'income');
  await services.createIncome(seed.userId, {
    categoryId: salary,
    accountId: seed.cash,
    amount: 500,
    date: '2026-11-03',
    note: 'October pay',
  });
  mockParams = {figure: 'received', length: 'month', back: 0};
  await renderInApp(<FigureScreen />);
  await fireEvent.press(await screen.findByRole('button', {name: /^October pay/}));
  expect(navigate).toHaveBeenLastCalledWith('UpdateIncomeScreen', {incomeId: expect.any(String)});
});

it('the longest in one go: the entries themselves, and a weekday’s average on a tap', async () => {
  const createEntry = (title: string, to: string) =>
    createTimeEntry(seed.userId, {title, startAt: at('2026-11-02', '08:00'), endAt: at('2026-11-02', to)});
  await createEntry('Work', '11:00');
  await createEntry('Call', '08:30');
  mockParams = {figure: 'longest', length: 'week', back: 0};
  await renderInApp(<FigureScreen />);
  await fireEvent.press(await screen.findByRole('button', {name: /^Work, .*3 h/}));
  expect(navigate).toHaveBeenLastCalledWith('TimeEntryScreen', {entryId: expect.any(String)});
  await fireEvent.press(screen.getByRole('button', {name: 'Monday: 3 h'}));
  expect(screen.getByText('Monday: 3 h')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('open-behind'));
  expect(navigate).toHaveBeenLastCalledWith('TimeDetailScreen', {of: 'all', key: '', length: 'week', back: 0});
});

it('the phone within one hour: only the apps of that hour', async () => {
  await saveScreenDays(seed.userId, [used('2026-11-02', '08:30', 1), used('2026-11-03', '20:00', 2)]);
  mockParams = {figure: 'phone', length: 'week', back: 0, when: whenKey({weekday: null, hour: 8})};
  await renderInApp(<FigureScreen />);
  await fireEvent.press(await screen.findByRole('button', {name: 'Maps, 30 min'}));
  expect(navigate).toHaveBeenLastCalledWith('AppUseScreen', {app: 'com.example.maps', name: 'Maps'});
  expect(screen.getByRole('header', {name: '08:00 – 09:00'})).toBeTruthy();
});

it('a time of day is drawn from the earliest and said as a clock says it; nothing known is said so', async () => {
  await saveScreenDays(seed.userId, [used('2026-11-02', '08:30', 1), used('2026-11-03', '07:00', 2)]);
  mockParams = {figure: 'picked', length: 'week', back: 0};
  await renderInApp(<FigureScreen />);
  expect(await screen.findByText('Latest days')).toBeTruthy();
  expect(screen.getByRole('button', {name: 'Monday, November 2, 08:30'})).toBeTruthy();
  expect(screen.getByText('The later it was, the taller the bar.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', {name: 'Oct 25 – Oct 31: Not known'}));
  expect(await screen.findByText('Nothing is known about this time.')).toBeTruthy();
});
