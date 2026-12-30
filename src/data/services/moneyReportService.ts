import {getAllExpensesByMonth} from './expenseService';
import {getRefundRowsByMonth} from './refundService';
import {getEntriesIn} from './timeService';
import {windowOf} from '../../domain/goalProgress';
import type {TimedTitles} from '../../domain/moneyDetail';
import type {MoneyRows} from '../../domain/moneyReport';
import type {Period} from '../../domain/period';

/** The payments of some days, and what came back in them, for the Money page of Stats. */
export const getMoneyRows = async (userId: string, period: Period): Promise<MoneyRows> => {
  const [expenses, refunds] = await Promise.all([
    getAllExpensesByMonth(userId, period),
    getRefundRowsByMonth(userId, period),
  ]);
  return {
    payments: expenses.map(expense => ({
      id: expense.id,
      title: expense.title,
      amount: expense.amount,
      categoryId: expense.categoryId,
      date: expense.date,
      recurring: Boolean(expense.recurringId),
      timeEntryId: expense.timeEntryId ?? null,
    })),
    refunds,
  };
};

/** What was being timed in some days, by the id a payment made meanwhile names. */
export const getTimedTitles = async (userId: string, period: Period): Promise<TimedTitles> =>
  new Map((await getEntriesIn(userId, windowOf(period))).map(({id, title, categoryId}) => [id, {title, categoryId}]));
