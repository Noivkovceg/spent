/** Whole years for Trends: read only when asked for, from the first year with a record, money from its own first. */
import {waitFor} from '@testing-library/react-native';
import * as trendsService from '../../../../../src/data/services/trendsService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {useYearTrends} from '../../../../../src/features/reports/hooks/useYearTrends';
import * as errorLog from '../../../../../src/platform/errorLog';
import {renderHookInApp} from '../../../../harness/render';
import {REPORTS_NOW, seedReports, type ReportsSeed} from '../../../../harness/reportsSeed';
import * as services from '../../../../harness/services';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

let seed: ReportsSeed;
beforeAll(async () => {
  jest.useFakeTimers({now: REPORTS_NOW, advanceTimers: true});
  seed = await seedReports();
});
afterAll(() => jest.useRealTimers());
afterEach(() => jest.restoreAllMocks());

const show = async () => {
  const view = await renderHookInApp(() => useYearTrends(true));
  await waitFor(() => expect(view.result.current).not.toBeNull());
  return view.result.current;
};

it('reads nothing while months are shown', async () => {
  const read = jest.spyOn(trendsService, 'getTrends');
  const view = await renderHookInApp(() => useYearTrends(false));
  expect(view.result.current).toBeNull();
  expect(read).not.toHaveBeenCalled();
});

it('one year alone, then the years before it; money begins with the first year that has any', async () => {
  // August to November: 3 × 1000, the feast 900 less 300 back, chai 20 and petrol 450.
  expect(await show()).toMatchObject({
    shown: [{key: '2026', spent: 4070, received: 15000}],
    runningKey: '2026',
    before: null,
    failed: false,
  });
  await services.createExpense(seed.userId, 'Petrol', 700, '', seed.fuel, '2025-05-05T10:00:00');
  const startAt = new Date(2024, 5, 7, 9).getTime();
  await createTimeEntry(seed.userId, {title: 'Work', startAt, endAt: startAt + 3_600_000});
  const years = await show();
  expect(years?.all.map(({key}) => key)).toEqual(['2024', '2025', '2026']);
  expect(years?.shown.map(({key, spent}) => [key, spent])).toEqual([
    ['2025', 700],
    ['2026', 4070],
  ]);
  // Only what was spent by this day of last year, and its records began in May.
  await services.createExpense(seed.userId, 'Petrol', 50, '', seed.fuel, '2025-12-30T10:00:00');
  expect((await show())?.before).toMatchObject({point: {spent: 700}, since: '2025-05-05'});
  // A first payment in January is no late start.
  await services.createExpense(seed.userId, 'Petrol', 5, '', seed.fuel, '2025-01-09T10:00:00');
  expect((await show())?.before).toMatchObject({point: {spent: 705}, since: null});
});

it('a failed read is logged and said', async () => {
  const logged = jest.spyOn(errorLog, 'appendErrorLog').mockImplementation(() => undefined);
  jest.spyOn(trendsService, 'getTrends').mockRejectedValue(new Error('db'));
  expect(await show()).toMatchObject({failed: true, shown: []});
  expect(logged).toHaveBeenCalled();
});
