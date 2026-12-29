/** Counted no further than asked: Today must not read a year of rows to say one sentence. */
import {database} from '../../../../src/data/database/database';
import {countRecordsUpTo} from '../../../../src/data/services/recordCount';
import {createExpense, deleteExpenseById} from '../../../../src/data/services/expenseService';
import {createHabit, setHabitEntry} from '../../../../src/data/services/habitService';
import {createTimeEntry} from '../../../../src/data/services/timeService';
import {seedAccounts, type AccountsSeed} from '../../../harness/accountsSeed';

let seed: AccountsSeed;
beforeEach(async () => {
  seed = await seedAccounts();
});

const pay = (title: string) => createExpense(seed.userId, title, 25, '', seed.snacks, '2026-11-02T10:00:00');

it('counts payments, timed entries and habit marks together, and not what was deleted', async () => {
  const before = await countRecordsUpTo(1000);
  const tea = await pay('Tea');
  const start = new Date('2026-11-02T09:00:00').getTime();
  await createTimeEntry(seed.userId, {title: 'Walk', startAt: start, endAt: start + 600_000});
  const habit = await createHabit(seed.userId, {title: 'Read', color: '#4588BB'});
  await setHabitEntry(habit, '2026-11-02', {state: 'done', value: 1});
  expect(await countRecordsUpTo(1000)).toBe(before + 3);
  await deleteExpenseById(tea);
  expect(await countRecordsUpTo(1000)).toBe(before + 2);
});

it('stops at the limit and leaves the other tables alone', async () => {
  await pay('Tea');
  await pay('Bread');
  await pay('Taxi');
  const get = jest.spyOn(database, 'get');
  expect(await countRecordsUpTo(2)).toBe(2);
  expect(get.mock.calls).toEqual([['expenses']]);
  get.mockRestore();
});
