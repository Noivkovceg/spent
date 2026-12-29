/** The month and today as the money widgets show them, read from the user's row and nothing else. Real schema and services on the LokiJS harness. */
import {readMonthNow} from '../../../../src/features/widgets/monthNow';
import * as services from '../../../harness/services';

const NOW = new Date(2026, 10, 6, 12, 0, 0);
let userId: string;
let food: string;
beforeEach(async () => {
  await services.deleteAllData();
  userId = await services.createUser('Aman', '');
  await services.createCurrency('TMT', 'm', 'Turkmenistan Manat', userId);
  food = await services.createCategory('Food', userId, 'pizza', '#111111', 'expense');
});

it('adds up the month it is and the day it is, beside the month’s budget', async () => {
  await services.upsertBudget(userId, 900, {kind: 'month', yearMonth: '2026-11'});
  await services.createExpense(userId, 'Bread', 30, '', food, '2026-11-06T09:00:00');
  await services.createExpense(userId, 'Rice', 70, '', food, '2026-11-02T09:00:00');
  await services.createExpense(userId, 'Last month', 500, '', food, '2026-10-31T09:00:00');
  const month = await readMonthNow({id: userId}, NOW);
  expect(month).toMatchObject({monthKey: '2026-11', todayKey: '2026-11-06', budget: 900, billsStillDue: 0});
  expect([month.month.spent, month.today.spent]).toEqual([100, 30]);
});

it('has no budget where none was set', async () => {
  const month = await readMonthNow({id: userId, monthStartDay: null}, NOW);
  expect(month).toMatchObject({budget: null, monthStartDay: 1});
  expect(month.month.spent).toBe(0);
});
