/** The rows of the Money page: payments with what made them, refunds under their payment's title. Real LokiJS. */
import {getMoneyRows, getTimedTitles} from '../../../../src/data/services/moneyReportService';
import {createTimeEntry} from '../../../../src/data/services/timeService';
import type {Period} from '../../../../src/domain/period';
import {seedAccounts} from '../../../harness/accountsSeed';
import * as services from '../../../harness/services';

const NOVEMBER: Period = {start: '2026-11-01', next: '2026-12-01'};

it('reads the payments of the days asked for, and the timer each was made during', async () => {
  const {userId, snacks} = await seedAccounts();
  const at = (clock: string): number => new Date(`2026-11-02T${clock}:00`).getTime();
  const work = await createTimeEntry(userId, {title: 'Work', startAt: at('08:00'), endAt: at('10:00')});
  await services.createExpense(userId, 'Taxi', 30, '', snacks, '2026-11-02T09:00:00', {timeEntryId: work});
  await services.createExpense(userId, 'Taxi', 30, '', snacks, '2026-10-31T09:00:00');
  const {payments, refunds} = await getMoneyRows(userId, NOVEMBER);
  expect(payments).toEqual([
    expect.objectContaining({title: 'Taxi', amount: 30, categoryId: snacks, recurring: false, timeEntryId: work}),
  ]);
  expect(refunds).toEqual([]);
  expect([...(await getTimedTitles(userId, NOVEMBER))]).toEqual([[work, {title: 'Work', categoryId: null}]]);
});
