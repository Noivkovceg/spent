/** "Years" on Trends: whole years as columns, a year's figures and categories, and the way to its months. */
import React from 'react';
import {fireEvent, screen, waitFor, within} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import '../../../../../src/i18n';
import {TrendsScreen} from '../../../../../src/features/reports/pro/TrendsScreen';
import {createIncome} from '../../../../../src/data/services/incomeService';
import * as reportPdf from '../../../../../src/pro/reportPdf';
import {setEntitlement} from '../../../../harness/mocks/entitlement';
import {renderInApp} from '../../../../harness/render';
import {REPORTS_NOW, seedReports} from '../../../../harness/reportsSeed';
import * as services from '../../../../harness/services';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/pro/entitlementStore', () =>
  require('../../../../harness/mocks/entitlement').entitlementStoreMock(),
);
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));
jest.mock('../../../../../src/ui/hooks/useFormatAmount', () => ({useFormatAmount: () => (n: number) => `₹${n}`}));

const Life = jest.fn((_props: object) => null);

beforeAll(async () => {
  jest.useFakeTimers({now: REPORTS_NOW, advanceTimers: true});
  setEntitlement({state: 'subscribed'});
  const {userId, fuel} = await seedReports();
  await services.createExpense(userId, 'Petrol', 700, '', fuel, '2025-05-05T10:00:00');
  await createIncome(userId, {categoryId: `inc_${userId}`, amount: 1000, date: '2025-05-01', note: ''});
});
afterAll(() => {
  jest.useRealTimers();
  setEntitlement();
});
afterEach(() => jest.restoreAllMocks());

const show = async () => {
  await renderInApp(<TrendsScreen life={Life} />);
  await fireEvent.press(await screen.findByRole('radio', {name: 'Whole years'}));
  await screen.findByTestId('year-trends');
};
const LAST_YEAR = '2025: money in ₹1000, spent ₹700, kept ₹300';

it('opens on this year so far, beside the year before; a tap shows that one and its categories', async () => {
  await show();
  expect(screen.getByRole('header', {name: '2026, so far'})).toBeOnTheScreen();
  expect(screen.getByLabelText('2026 so far: money in ₹15000, spent ₹4070, kept ₹10930')).toBeOnTheScreen();
  expect(screen.getByLabelText('Fuel, ₹2350 over 2 years')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText(LAST_YEAR));
  expect(screen.getByRole('header', {name: '2025'})).toBeOnTheScreen();
  expect(screen.getByText('30% of money in')).toBeOnTheScreen();
  expect(screen.getByLabelText('Fuel, ₹700 in 2025')).toBeOnTheScreen();
  // Tapped again, it is let go.
  await fireEvent.press(screen.getByLabelText(LAST_YEAR));
  expect(screen.getByRole('header', {name: '2026, so far'})).toBeOnTheScreen();
});

it('a category takes over the chart, and gives it back', async () => {
  await show();
  await fireEvent.press(screen.getByLabelText('Fuel, ₹2350 over 2 years'));
  expect(screen.getByLabelText('2025: ₹700')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('All spending'));
  expect(screen.getByLabelText(LAST_YEAR)).toBeOnTheScreen();
});

it('holds this year against the same day of last year, and a category against its own', async () => {
  await show();
  const line = screen.getByTestId('same-day-last-year');
  expect(line).toHaveTextContent(/last year you had spent ₹700\. This year it is ₹3370 more\.\s*Your records began on/);
  await fireEvent.press(screen.getByLabelText('Fuel, ₹2350 over 2 years'));
  expect(screen.getByTestId('same-day-last-year')).toHaveTextContent(/₹700\. This year it is ₹950 more\./);
  // A year that is over is held against nothing.
  await fireEvent.press(screen.getByLabelText('2025: ₹700'));
  expect(screen.queryByTestId('same-day-last-year')).toBeNull();
});

it('time, phone and habits get the same years', async () => {
  await show();
  expect(Life).toHaveBeenLastCalledWith(
    expect.objectContaining({
      span: 'years',
      months: [expect.objectContaining({name: '2025'}), expect.objectContaining({name: '2026 so far'})],
    }),
    undefined,
  );
});

it('shares the years as a document', async () => {
  const shared = jest.spyOn(reportPdf, 'shareReportPdf').mockResolvedValue('shared');
  // The sheet that says what the PDF holds answers Share.
  jest.spyOn(SheetManager, 'show').mockResolvedValue(true);
  await show();
  await fireEvent.press(screen.getByLabelText('Share as PDF'));
  await waitFor(() => expect(shared).toHaveBeenCalled());
  const [doc, name] = shared.mock.calls[0] ?? [];
  expect(name).toBe('zero trends 2025 2026');
  const text = JSON.stringify(doc);
  expect(text).toContain('2026 so far');
  expect(text).toContain('"Year"');
});

it('opens a year month by month: its twelve months, up to December', async () => {
  await show();
  await fireEvent.press(screen.getByLabelText(LAST_YEAR));
  await fireEvent.press(screen.getByTestId('open-year'));
  expect(screen.queryByTestId('year-trends')).toBeNull();
  const title = within(await screen.findByTestId('trends-period'));
  expect(title.getByRole('header', {name: 'December 2025'})).toBeOnTheScreen();
  expect(screen.getByLabelText(/^January 2025: /)).toBeOnTheScreen();
});
