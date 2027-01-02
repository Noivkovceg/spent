/**
 * The way to the monthly review from Stats (Spent): on Money as on Time, for the month on the page, and
 * for the last one that is over while this one still runs. On Fri 13 November 2026, the app's own English.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {ReportsScreen} from '../../../../../src/features/reports/screens/ReportsScreen';
import {ReviewLink} from '../../../../../src/features/review/components/ReviewLink';
import {periodFor} from '../../../../../src/domain/period';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(60_000);

const settle = () => act(() => jest.advanceTimersByTimeAsync(300));

beforeEach(async () => {
  jest.useFakeTimers({now: new Date(2026, 10, 13, 12), advanceTimers: true});
  jest.mocked(navigate).mockClear();
  await seedAccounts();
});
afterEach(() => jest.useRealTimers());

it('stands on Money, and opens the last month that is over', async () => {
  await renderInApp(<ReportsScreen timeBody={() => null} review={ReviewLink} />);
  await settle();
  await fireEvent.press(screen.getByRole('button', {name: 'Look back on October'}));
  expect(navigate).toHaveBeenLastCalledWith('MonthReviewScreen', {month: '2026-10'});
});

it('an earlier month on the page has its own review', async () => {
  await renderInApp(<ReviewLink period={periodFor('2026-08')} />);
  await settle();
  await fireEvent.press(screen.getByRole('button', {name: 'Look back on August'}));
  expect(navigate).toHaveBeenLastCalledWith('MonthReviewScreen', {month: '2026-08'});
  await fireEvent.press(screen.getByRole('button', {name: 'Look back on 2026'}));
  expect(navigate).toHaveBeenLastCalledWith('YearReviewScreen', {year: 2026});
});
