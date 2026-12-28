/** What a search looks through: everything of the user's, each with its day, its money and its time. */
import {getSearchRecords} from '../../../../src/data/services/searchService';
import {createExpense} from '../../../../src/data/services/expenseService';
import {createIncome} from '../../../../src/data/services/incomeService';
import {createRefund} from '../../../../src/data/services/refundService';
import {createTask, setTaskDone} from '../../../../src/data/services/taskService';
import {createTimeEntry, startTimer} from '../../../../src/data/services/timeService';
import {HOUR_MS} from '../../../../src/domain/time';
import {seedAccounts} from '../../../harness/accountsSeed';
import {createCategory} from '../../../harness/services';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const NOW = at('2026-11-06', '12:00');
beforeEach(() => jest.useFakeTimers({now: NOW, advanceTimers: true}));
afterEach(() => jest.useRealTimers());

it('gives spending with what came back, money in, time and tasks', async () => {
  const {userId, snacks} = await seedAccounts();
  const taxi = await createExpense(userId, 'Taxi', 60, 'home', snacks, '2026-11-02T10:00:00');
  await createRefund(taxi, {amount: 10, date: '2026-11-03', note: ''});
  await createRefund(taxi, {amount: 5, date: '2026-11-04', note: ''});
  await createTimeEntry(userId, {
    title: 'Ride',
    startAt: at('2026-11-01', '23:30'),
    endAt: at('2026-11-02', '00:30'),
  });
  await startTimer(userId, {title: 'Going'}, {startAt: NOW - 2 * HOUR_MS});
  await createTask(userId, {title: 'Any day'});
  await createTask(userId, {title: 'Planned', plannedDay: '2026-11-09'});
  await setTaskDone(await createTask(userId, {title: 'Did it'}), true, at('2026-11-05', '09:00'));

  const byTitle = Object.fromEntries((await getSearchRecords(userId)).map(record => [record.title, record]));
  expect(byTitle['Taxi']).toMatchObject({
    kind: 'expense',
    id: taxi,
    note: 'home',
    categoryId: snacks,
    day: '2026-11-02',
    amount: 60,
    refunded: 15,
  });
  // Under the day it began; one still going up to now.
  expect(byTitle['Ride']).toMatchObject({kind: 'time', day: '2026-11-01', ms: HOUR_MS});
  expect(byTitle['Going']).toMatchObject({kind: 'time', ms: 2 * HOUR_MS});
  expect(byTitle['Any day']).toMatchObject({kind: 'task', day: '', done: false});
  expect(byTitle['Planned']).toMatchObject({day: '2026-11-09', done: false});
  expect(byTitle['Did it']).toMatchObject({day: '2026-11-05', done: true});
});

it('money in is found by its note', async () => {
  const {userId} = await seedAccounts();
  const categoryId = await createCategory('Pay', userId, 'banknote', '#111111', 'income');
  await createIncome(userId, {categoryId, amount: 900, date: '2026-11-01', note: 'Salary'});
  const [found] = (await getSearchRecords(userId)).filter(({kind}) => kind === 'income');
  expect(found).toMatchObject({title: 'Salary', amount: 900, refunded: 0, day: '2026-11-01'});
});
