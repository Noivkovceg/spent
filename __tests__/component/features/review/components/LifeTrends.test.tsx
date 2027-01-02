/** Under the money of Trends: the same months in time, phone and habits, and the days that go together. */
import React from 'react';
import {fireEvent, screen, within} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {saveScreenDays} from '../../../../../src/data/services/screenTimeService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {daysOf} from '../../../../../src/domain/period';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {LifeTrends} from '../../../../../src/features/review/components/LifeTrends';
import type {LifeTrendsPart} from '../../../../../src/ui/lifeTrends';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

jest.mock('../../../../../src/platform/navigationUtils', () => ({navigate: jest.fn()}));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const MONTHS: LifeTrendsPart['months'] = [
  {key: '2026-10', period: {start: '2026-10-01', next: '2026-11-01'}, label: 'Oct', name: 'October 2026'},
  {key: '2026-11', period: {start: '2026-11-01', next: '2026-12-01'}, label: 'Nov', name: 'November 2026 so far'},
];
let userId: string;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-06', '12:00'), advanceTimers: true});
  userId = (await seedAccounts()).userId;
});
afterEach(() => jest.useRealTimers());

it('shows the newest month, then the one tapped in every figure; one month alone draws nothing', async () => {
  await createTimeEntry(userId, {title: 'Work', startAt: at('2026-10-05', '09:00'), endAt: at('2026-10-05', '11:00')});
  await createTimeEntry(userId, {title: 'Work', startAt: at('2026-11-02', '09:00'), endAt: at('2026-11-02', '10:00')});
  await saveScreenDays(userId, [{day: '2026-11-02', ms: 60_000, unlocks: 1, spans: [], apps: []}]);
  await renderInApp(<LifeTrends months={MONTHS} />);
  const time = within(await screen.findByTestId('life-trends-time'));
  expect(time.getByText('1 h')).toBeOnTheScreen();
  await fireEvent.press(time.getByRole('button', {name: 'October 2026: 2 h'}));
  expect(time.getByText('October 2026')).toBeOnTheScreen();
  expect(time.getByText('2 h')).toBeOnTheScreen();
  await fireEvent.press(time.getByTestId('open-time'));
  expect(navigate).toHaveBeenLastCalledWith('TimeDetailScreen', {of: 'all', key: '', length: 'month', back: 1});
  expect(screen.queryByTestId('life-trends-phone')).toBeNull();
  expect(screen.queryByText('Days that go together')).toBeNull();
});

it('tells which days go together, with both sides and the caution', async () => {
  const days = daysOf({start: '2026-10-01', next: '2026-11-01'});
  await saveScreenDays(
    userId,
    days.map((day, index) => ({day, ms: (index % 2 ? 4 : 2) * 3_600_000, unlocks: 1, spans: [], apps: []})),
  );
  for (const day of days.filter((_, index) => index % 2 === 0)) {
    await createTimeEntry(userId, {title: 'Reading', startAt: at(day, '20:00'), endAt: at(day, '21:00')});
  }
  await renderInApp(<LifeTrends months={MONTHS} />);
  await fireEvent.press(
    await screen.findByRole('button', {
      name: 'Reading: less phone on those days. 16 days with, 2 h. 15 without, 4 h',
    }),
  );
  expect(navigate).toHaveBeenLastCalledWith('TogetherScreen', {
    mark: {of: 'activity', title: 'Reading'},
    measure: 'phone',
    period: {start: '2026-10-01', next: '2026-12-01'},
  });
  expect(screen.getByText(/does not say that one caused the other/)).toBeOnTheScreen();
});

it('puts whole years beside each other, with no page of a month to open', async () => {
  await createTimeEntry(userId, {title: 'Work', startAt: at('2025-10-05', '09:00'), endAt: at('2025-10-05', '11:00')});
  await createTimeEntry(userId, {title: 'Work', startAt: at('2026-11-02', '09:00'), endAt: at('2026-11-02', '10:00')});
  const years: LifeTrendsPart['months'] = [
    {key: '2025', period: {start: '2025-01-01', next: '2026-01-01'}, label: '2025', name: '2025'},
    {key: '2026', period: {start: '2026-01-01', next: '2027-01-01'}, label: '2026', name: '2026 so far'},
  ];
  await renderInApp(<LifeTrends months={years} span="years" />);
  const time = within(await screen.findByTestId('life-trends-time'));
  await fireEvent.press(time.getByRole('button', {name: '2025: 2 h'}));
  expect(time.getByText('2 h')).toBeOnTheScreen();
  expect(screen.getByText('The same years in time, phone and habits')).toBeOnTheScreen();
  expect(screen.queryByTestId('open-time')).toBeNull();
});
