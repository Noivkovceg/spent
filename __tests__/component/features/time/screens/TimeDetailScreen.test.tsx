/**
 * One activity or category over the last weeks (Spent): the figure beside the week before, the bars a
 * tap looks at, and every time it was done. The sums are domain/timeDetail's. Real LokiJS database, the
 * app's own English, noon on Friday 6 Nov 2026.
 */
import React from 'react';
import {fireEvent, screen, within} from '@testing-library/react-native';
import {store} from '../../../../../src/store/store';
import {fetchCategories} from '../../../../../src/store/slices/categoryDataSlice';
import en from '../../../../../src/i18n/locales/en.json';
import {TimeDetailScreen} from '../../../../../src/features/time/screens/TimeDetailScreen';
import {createTimeEntry, startTimer} from '../../../../../src/data/services/timeService';
import {getRunningEntry} from '../../../../harness/runningEntry';
import {goBack, navigate} from '../../../../../src/platform/navigationUtils';
import type {HomeStackParamList} from '../../../../../src/navigation/types';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

let mockParams: HomeStackParamList['TimeDetailScreen'];
jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
}));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));

jest.setTimeout(30_000);

const english = (namespace: 'time' | 'timeReport') =>
  Object.fromEntries(Object.entries(en[namespace]).map(([key, text]) => [`${namespace}.${key}`, text]));
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-06', '12:00'), advanceTimers: true});
  jest.mocked(navigate).mockClear();
  jest.mocked(goBack).mockClear();
  setMockUses24HourClock(true);
  setMockTranslations({...english('time'), ...english('timeReport'), 'timeReport.times': en.timeReport.times_other});
  seed = await seedAccounts();
  await store.dispatch(fetchCategories());
  await did('Reading', '2026-10-27', '20:00', '21:00');
  await did('Reading', '2026-11-02', '20:00', '20:30');
  await did('Reading', '2026-11-04', '20:00', '21:00');
  await did('Letters', '2026-11-04', '09:00', '09:20');
});
afterEach(() => {
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const did = (title: string, day: string, from: string, to: string) =>
  createTimeEntry(seed.userId, {title, categoryId: seed.snacks, startAt: at(day, from), endAt: at(day, to)});
const total = () => within(screen.getByTestId('time-detail-total'));

it('an activity: this week beside the last, another week on a tap, every time it was done, and Start', async () => {
  mockParams = {of: 'activity', key: 'reading', title: 'Reading', length: 'week', back: 0};
  await renderInApp(<TimeDetailScreen />);
  expect(await total().findByText('1 h 30 min')).toBeTruthy();
  expect(screen.getByRole('header', {name: 'Reading'})).toBeTruthy();
  expect(total().getByText('This week')).toBeTruthy();
  expect(total().getByText('2 times · 45 min each time')).toBeTruthy();
  expect(total().getByText('30 min more than the week before')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Wed, Nov 4, 20:00 – 21:00, 1 h'));
  expect(navigate).toHaveBeenCalledWith('TimeEntryScreen', {entryId: expect.any(String)});

  await fireEvent.press(screen.getByRole('button', {name: 'Oct 25: 1 h'}));
  expect(await total().findByText('Oct 25 – Oct 31')).toBeTruthy();
  expect(total().getByText('1 h')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', {name: 'Start timer'}));
  expect(await getRunningEntry(seed.userId)).toMatchObject({title: 'Reading', categoryId: seed.snacks});
  expect(goBack).toHaveBeenCalled();
});

it('an activity being timed now is stopped from its page, not started again', async () => {
  await startTimer(seed.userId, {title: 'Reading'});
  mockParams = {of: 'activity', key: 'reading', title: 'Reading', length: 'week', back: 0};
  await renderInApp(<TimeDetailScreen />);
  const stop = await screen.findByRole('button', {name: 'Stop'});
  expect(screen.queryByRole('button', {name: 'Start timer'})).toBeNull();
  await fireEvent.press(stop);
  expect(await screen.findByRole('button', {name: 'Start timer'})).toBeTruthy();
  expect(await getRunningEntry(seed.userId)).toBeNull();
});

it('a category says what it was made of, and each opens its own page', async () => {
  mockParams = {of: 'category', key: seed.snacks, length: 'week', back: 0};
  await renderInApp(<TimeDetailScreen />);
  expect(await total().findByText('1 h 50 min')).toBeTruthy();
  expect(screen.queryByRole('button', {name: 'Start timer'})).toBeNull();
  await fireEvent.press(screen.getByLabelText('Reading, 2 times, 1 h 30 min'));
  expect(navigate).toHaveBeenCalledWith('TimeDetailScreen', {
    of: 'activity',
    key: 'reading',
    title: 'Reading',
    length: 'week',
    back: 0,
  });
});

it('everything, cut down to a weekday and then to an hour of it', async () => {
  mockParams = {of: 'all', key: '', length: 'week', back: 0, when: '3-'};
  await renderInApp(<TimeDetailScreen />);
  // Wednesday: an hour of reading and twenty minutes of letters.
  expect(await total().findByText('1 h 20 min')).toBeTruthy();
  expect(screen.queryByRole('header', {name: 'On which days'})).toBeNull();
  await fireEvent.press(screen.getByRole('button', {name: /^20:00 – 21:00: 1 h/}));
  await fireEvent.press(screen.getByTestId('open-hour'));
  expect(navigate).toHaveBeenLastCalledWith('TimeDetailScreen', {
    of: 'all',
    key: '',
    length: 'week',
    back: 0,
    when: '3-20',
  });
});
