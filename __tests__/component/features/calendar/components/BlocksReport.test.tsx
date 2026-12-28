/**
 * What the time blocks came to (Spent, stage 2), on Stats and under the calendar's week and month: a
 * block's time, how much of it had a name, the money spent in it, and its days on a tap. Real LokiJS
 * database, the app's own English, the first week of November 2026 seen from Friday noon.
 */
import React from 'react';
import {act, fireEvent, screen, within} from '@testing-library/react-native';
import {BlocksReport} from '../../../../../src/features/calendar/components/BlocksReport';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {TODAY, at, calendarEnglish, seedCalendar} from '../../../../harness/calendarSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

// The first render loads every module, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

const WEEK = {start: '2026-11-01', next: '2026-11-08'} as const;
let seed: Awaited<ReturnType<typeof seedCalendar>>;
beforeEach(async () => {
  jest.useFakeTimers({now: at('12:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
  seed = await seedCalendar();
});
afterEach(() => {
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

it('says for each block how long, how much of it had a name, and what was paid in it', async () => {
  await seed.did('Audiobook', '08:10', '08:50', '2026-11-04');
  await seed.pay('Taxi', 200, '2026-11-04T08:20:00');
  await seed.pay('Taxi', 220, `${TODAY}T08:20:00`);
  await seed.pay('Bus ticket', 30, '2026-11-03T08:05:00');
  await renderInApp(<BlocksReport period={WEEK} />);
  const commute = await screen.findByTestId('block-total-commute');
  expect(commute.props['accessibilityLabel']).toBe(
    'Commute, 5 h, 40 min on named things, 4 h 20 min not named, ₹450 in 3 payments · Taxi 2 times',
  );
  // Nothing in it had a name: the average says more than a zero.
  expect(screen.getByTestId('block-total-lunch').props['accessibilityLabel']).toBe('Lunch, 4 h, 1 h a day on average');

  await fireEvent.press(commute);
  expect(commute).toBeExpanded();
  const detail = within(screen.getByTestId('block-detail'));
  expect(detail.getByText('1 h a day on average')).toBeTruthy();
  expect(detail.getByText('What was paid for')).toBeTruthy();
  expect(detail.getByText('Taxi 2 times')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', {name: /^Wednesday, November 4/}));
  expect(screen.getByText('Wed, Nov 4 · 1 h · ₹200 spent')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', {name: 'Show this day'}));
  expect(navigate).toHaveBeenCalledWith('TabStack', {screen: 'CalendarScreen', params: {day: '2026-11-04'}});
  await fireEvent.press(commute);
  expect(screen.queryByTestId('block-detail')).toBeNull();
});

it('is not there for days still to come', async () => {
  await renderInApp(<BlocksReport period={{start: '2026-12-01', next: '2027-01-01'}} />);
  await act(async () => jest.advanceTimersByTime(50));
  expect(screen.queryByText('Time blocks')).toBeNull();
});
