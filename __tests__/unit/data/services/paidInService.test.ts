/**
 * Schema v9 (Spent): an entry made in another currency keeps what was handed over beside what it came
 * to, on the real services and a LokiJS database.
 */
import * as services from '../../../harness/services';
import {database} from '../../../../src/data/database/database';
import {periodFor} from '../../../../src/domain/period';
import {defaultIncomeCategoryId} from '../../../../src/data/database/defaultIncomeCategory';
import {getExpenseById, updateExpenseById} from '../../../../src/data/services/expenseService';
import {getIncomesByMonth, updateIncome} from '../../../../src/data/services/incomeService';
import {getUsedCurrencies} from '../../../../src/data/services/paidInService';

const NOVEMBER = periodFor('2026-11');
const DOLLARS = {currency: 'USD', amount: 20, rate: 19.5};
let userId = '';
let food = '';

beforeEach(async () => {
  await services.deleteAllData();
  userId = await services.createUser('Asha', '');
  await services.createCurrency('TMT', 'm', 'Turkmenistani Manat', userId);
  food = await services.createCategory('Food', userId, 'pizza', '#111111', 'expense');
});

const spend = (day: string, paidIn?: typeof DOLLARS | null) =>
  services.createExpense(userId, 'Software', 390, '', food, `${day}T10:00:00`, {paidIn});
const paidInOfExpense = async (id: string) => (await getExpenseById(id))?.paidIn;

it('an expense keeps the currency, the amount and the rate, and counts in the user’s own', async () => {
  const id = await spend('2026-11-05', DOLLARS);
  expect(await getExpenseById(id)).toMatchObject({amount: 390, paidIn: DOLLARS});
  const [listed] = await services.getAllExpensesByMonth(userId, NOVEMBER);
  expect(listed).toMatchObject({amount: 390, paidIn: DOLLARS});
  // One paid in the user's own currency says nothing more.
  expect(await paidInOfExpense(await spend('2026-11-06'))).toBeNull();
});

it('an edit changes it, takes it off, or leaves it with the words alone', async () => {
  const id = await spend('2026-11-05', DOLLARS);
  await updateExpenseById(id, undefined, 'Hosting');
  expect(await paidInOfExpense(id)).toEqual(DOLLARS);
  const more = {...DOLLARS, amount: 30};
  await updateExpenseById(id, undefined, undefined, 585, undefined, undefined, undefined, undefined, more);
  expect(await getExpenseById(id)).toMatchObject({amount: 585, paidIn: more});
  await updateExpenseById(id, undefined, undefined, 585, undefined, undefined, undefined, undefined, null);
  expect(await paidInOfExpense(id)).toBeNull();
});

it('a new amount with no word on the currency drops the old one: "20 USD" would be false beside it', async () => {
  const id = await spend('2026-11-05', DOLLARS);
  await updateExpenseById(id, undefined, undefined, 390);
  expect(await paidInOfExpense(id)).toEqual(DOLLARS);
  await updateExpenseById(id, undefined, undefined, 400);
  expect(await paidInOfExpense(id)).toBeNull();
});

it('money in keeps it by the same rules', async () => {
  const categoryId = defaultIncomeCategoryId(userId);
  const paidIn = {currency: 'USD', amount: 100, rate: 19.4};
  const id = await services.createIncome(userId, {categoryId, amount: 1940, date: '2026-11-03', note: '', paidIn});
  const kept = async () => (await getIncomesByMonth(userId, NOVEMBER)).find(income => income.id === id);
  expect(await kept()).toMatchObject({amount: 1940, paidIn});
  await updateIncome(id, {note: 'Site for a client'});
  expect((await kept())?.paidIn).toEqual(paidIn);
  await updateIncome(id, {amount: 2000});
  expect((await kept())?.paidIn).toBeNull();
});

it('stores half a fact as none', async () => {
  expect(await paidInOfExpense(await spend('2026-11-05', {...DOLLARS, rate: 0}))).toBeNull();
});

describe('getUsedCurrencies', () => {
  it('lists each currency once, the last used first, with the rate it had then', async () => {
    await spend('2026-11-02', {currency: 'EUR', amount: 10, rate: 21});
    await spend('2026-11-05', DOLLARS);
    await spend('2026-11-01', {...DOLLARS, rate: 18});
    await services.createIncome(userId, {
      categoryId: defaultIncomeCategoryId(userId),
      amount: 200,
      date: '2026-11-09',
      note: '',
      paidIn: {currency: 'USD', amount: 10, rate: 20},
    });
    await spend('2026-11-10');
    expect(await getUsedCurrencies(userId)).toEqual([
      {currency: 'USD', rate: 20},
      {currency: 'EUR', rate: 21},
    ]);
  });

  it('is empty for someone who has only used their own, and never another user’s', async () => {
    await spend('2026-11-05');
    expect(await getUsedCurrencies(userId)).toEqual([]);
    await spend('2026-11-05', DOLLARS);
    expect(await getUsedCurrencies('someone-else')).toEqual([]);
    expect(await database.get('expenses').query().fetchCount()).toBe(2);
  });
});
