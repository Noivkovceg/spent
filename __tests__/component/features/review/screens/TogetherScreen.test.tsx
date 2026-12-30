/**
 * The days behind one line of "Days that go together" (Spent). The sums are domain/goTogether's. Real LokiJS
 * database, the app's own English, noon on Friday 6 Nov 2026.
 */
import React from 'react';
import {fireEvent, screen, within} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {saveScreenDays} from '../../../../../src/data/services/screenTimeService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {daysOf} from '../../../../../src/domain/period';
import {TogetherScreen} from '../../../../../src/features/review/screens/TogetherScreen';
import type {HomeStackParamList} from '../../../../../src/navigation/types';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

let mockParams: HomeStackParamList['TogetherScreen'];
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
}));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));

jest.setTimeout(30_000);

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const PERIOD = {start: '2026-09-01', next: '2026-11-01'} as const;

beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-06', '12:00'), advanceTimers: true});
  const {userId} = await seedAccounts();
  const days = daysOf(PERIOD);
  await saveScreenDays(
    userId,
    days.map((day, index) => ({day, ms: (index % 2 ? 4 : 2) * 3_600_000, unlocks: 1, spans: [], apps: []})),
  );
  for (const day of days.filter((_, index) => index % 2 === 0)) {
    await createTimeEntry(userId, {title: 'Reading', startAt: at(day, '20:00'), endAt: at(day, '21:00')});
  }
});
afterEach(() => jest.useRealTimers());

it('both sides over all of it, by month and within weekdays, and the days of either side', async () => {
  mockParams = {mark: {of: 'activity', title: 'Reading'}, measure: 'phone', period: PERIOD};
  await renderInApp(<TogetherScreen />);
  const whole = within(await screen.findByTestId('together-all'));
  expect(whole.getByText('2 h')).toBeTruthy();
  expect(whole.getByText('4 h')).toBeTruthy();
  expect(screen.getByText('September 2026')).toBeTruthy();
  expect(screen.getByRole('header', {name: 'On the same weekdays'})).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', {name: 'Sat, Oct 31, 2 h'}));
  expect(navigate).toHaveBeenLastCalledWith('TabStack', {screen: 'CalendarScreen', params: {day: '2026-10-31'}});
  await fireEvent.press(screen.getByRole('radio', {name: 'Without it'}));
  expect(screen.getByRole('button', {name: 'Fri, Oct 30, 4 h'})).toBeTruthy();

  await fireEvent.press(screen.getByTestId('open-mark'));
  expect(navigate).toHaveBeenLastCalledWith('TimeDetailScreen', {
    of: 'activity',
    key: 'reading',
    title: 'Reading',
    length: 'month',
    back: 0,
  });
});

it('a thing nothing is known about any more is said to be so', async () => {
  mockParams = {mark: {of: 'paid', title: 'Taxi'}, measure: 'time', period: PERIOD};
  await renderInApp(<TogetherScreen />);
  expect(await screen.findByText('Nothing is known about this time.')).toBeTruthy();
});
