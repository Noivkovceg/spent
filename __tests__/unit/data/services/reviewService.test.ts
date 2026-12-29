/** What the monthly review and the to-do list read (Spent, stage 4), on a real (LokiJS) database. */
import {
  getFinishedMonths,
  getGoalRows,
  getMonthCounts,
  getReviewRows,
  getTaskProgress,
  getWeekRows,
  getWeekStatRows,
} from '../../../../src/data/services/reviewService';
import {createHabit, setHabitArchived, setHabitEntry} from '../../../../src/data/services/habitService';
import {updateMonthReview} from '../../../../src/data/services/goalService';
import {createRefund} from '../../../../src/data/services/refundService';
import {createTask, setTaskDone} from '../../../../src/data/services/taskService';
import {createTimeEntry} from '../../../../src/data/services/timeService';
import {createBlockRule} from '../../../../src/data/services/blockService';
import {periodFor} from '../../../../src/domain/period';
import {seedAccounts, type AccountsSeed} from '../../../harness/accountsSeed';
import {createExpense} from '../../../harness/services';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const NOVEMBER = periodFor('2026-11');
const OCTOBER = periodFor('2026-10');

let seed: AccountsSeed;
beforeEach(async () => {
  seed = await seedAccounts();
});

const pay = (title: string, date: string, timeEntryId: string | null = null) =>
  createExpense(seed.userId, title, 20, '', seed.snacks, date, {timeEntryId});
const timed = (title: string, day: string, from: string, to: string, taskId: string | null = null) =>
  createTimeEntry(seed.userId, {title, taskId, startAt: at(day, from), endAt: at(day, to)}, at('2026-12-20', '12:00'));

it('reads both months, and the tasks ticked off in the later one with all the time spent on them', async () => {
  const ride = await timed('Commute', '2026-11-03', '08:00', '09:00');
  const taxi = await pay('Taxi', '2026-11-03T08:20:00', ride);
  await pay('Taxi', '2026-10-31T23:50:00');
  await pay('Too early', '2026-09-30T23:50:00');
  await pay('Too late', '2026-12-01T00:10:00');
  await createRefund(taxi, {amount: 5, date: '2026-11-05', note: ''});
  await createBlockRule(
    seed.userId,
    {title: 'Work', categoryId: null, color: '#112233', days: 62, startMinute: 540, endMinute: 1020},
    '2026-10-01',
  );
  const report = await createTask(seed.userId, {title: 'Report', minutes: 60});
  const later = await createTask(seed.userId, {title: 'Later', minutes: 60});
  const plain = await createTask(seed.userId, {title: 'No plan'});
  await timed('', '2026-10-30', '10:00', '11:00', report);
  await timed('', '2026-11-02', '10:00', '11:00', report);
  await setTaskDone(report, true, at('2026-11-02', '11:00'));
  await setTaskDone(plain, true, at('2026-11-02', '11:00'));
  await setTaskDone(later, true, at('2026-12-02', '11:00'));
  const habit = await createHabit(seed.userId, {title: 'Read', color: '#112233'});
  await setHabitEntry(habit, '2026-10-01', {state: 'done', value: 0});
  await setHabitEntry(habit, '2026-09-30', {state: 'done', value: 0});

  const rows = await getReviewRows(seed.userId, NOVEMBER, OCTOBER);
  expect(rows.payments.map(({title, date, timeEntryId}) => ({title, date, timeEntryId}))).toEqual(
    expect.arrayContaining([
      {title: 'Taxi', date: '2026-11-03T08:20:00', timeEntryId: ride},
      {title: 'Taxi', date: '2026-10-31T23:50:00', timeEntryId: null},
    ]),
  );
  expect(rows.payments).toHaveLength(2);
  expect(rows.refunds).toMatchObject([{title: 'Taxi', amount: 5, date: '2026-11-05', categoryId: seed.snacks}]);
  expect(rows.entries).toHaveLength(3);
  expect(rows.rules.map(rule => rule.title)).toEqual(['Work']);
  expect(rows.tasks).toEqual([{id: report, title: 'Report', minutes: 60}]);
  // Also the hour of the month before: it went into the same task.
  expect(rows.taskEntries.map(entry => entry.taskId)).toEqual([report, report]);
  expect(rows.habits.map(one => one.title)).toEqual(['Read']);
  expect(rows.habitEntries.map(entry => entry.day)).toEqual(['2026-10-01']);
});

it('reads a week’s habits from far enough back to know how its first days read', async () => {
  await pay('Lunch', '2026-11-02T00:00:00');
  await pay('Too early', '2026-11-01T23:59:00');
  const run = await createHabit(seed.userId, {title: 'Run', color: '#112233', times: 1, perDays: 7});
  for (const day of ['2026-10-17', '2026-10-18', '2026-11-15', '2026-11-16'] as const) {
    await setHabitEntry(run, day, {state: 'done', value: 0});
  }
  const week = {start: '2026-11-09', next: '2026-11-16'} as const;
  const rows = await getWeekRows(seed.userId, week, {start: '2026-11-02', next: '2026-11-09'});
  expect(rows.payments.map(payment => payment.title)).toEqual(['Lunch']);
  // Two rounds of seven days and one more before the 2nd.
  expect(rows.habitEntries.map(entry => entry.day)).toEqual(['2026-10-18', '2026-11-15']);
});

it('reads the two weeks the stats widgets show, and the habits from far enough back', async () => {
  const both = {start: '2026-10-26', next: '2026-11-09'} as const;
  expect(await getWeekStatRows(seed.userId, both)).toEqual({
    payments: [],
    refunds: [],
    entries: [],
    habits: [],
    habitEntries: [],
  });
  const taxi = await pay('Taxi', '2026-11-03T08:20:00');
  await pay('Too early', '2026-10-25T23:50:00');
  await pay('Too late', '2026-11-09T00:10:00');
  await createRefund(taxi, {amount: 5, date: '2026-11-05', note: ''});
  await timed('Commute', '2026-10-26', '08:00', '09:00');
  await timed('Older', '2026-10-25', '08:00', '09:00');
  // Once in thirty days: one tick before the two weeks still speaks for their first days.
  const habit = await createHabit(seed.userId, {title: 'Tidy', color: '#112233', times: 1, perDays: 30});
  await setHabitEntry(habit, '2026-10-10', {state: 'done', value: 1});
  await setHabitEntry(habit, '2026-11-10', {state: 'done', value: 1});
  const rows = await getWeekStatRows(seed.userId, both);
  expect(rows.payments.map(({title}) => title)).toEqual(['Taxi']);
  expect(rows.refunds.map(({amount}) => amount)).toEqual([5]);
  expect(rows.entries.map(({title}) => title)).toEqual(['Commute']);
  expect(rows.habits.map(({title}) => title)).toEqual(['Tidy']);
  expect(rows.habitEntries.map(({day}) => day)).toEqual(['2026-10-10']);
});

it('counts a month by its own days, also when it begins on the 10th', async () => {
  await pay('Lunch', '2026-11-10T12:00:00');
  await pay('Lunch', '2026-12-09T12:00:00');
  await pay('Lunch', '2026-12-10T00:00:00');
  await timed('Study', '2026-11-20', '09:00', '10:00');
  const habit = await createHabit(seed.userId, {title: 'Read', color: '#112233'});
  await setHabitEntry(habit, '2026-11-09', {state: 'done', value: 0});
  await setHabitEntry(habit, '2026-11-10', {state: 'done', value: 0});
  expect(await getMonthCounts(seed.userId, periodFor('2026-11', 10))).toEqual({payments: 2, entries: 1, habitDays: 1});
  expect(await getMonthCounts('nobody', NOVEMBER)).toEqual({payments: 0, entries: 0, habitDays: 0});
});

it('only finished reviews are listed, the latest first', async () => {
  await updateMonthReview(seed.userId, '2026-09', {finishedAt: 1});
  await updateMonthReview(seed.userId, '2026-11', {finishedAt: 2});
  await updateMonthReview(seed.userId, '2026-10', {wentWell: 'Not finished yet'});
  expect(await getFinishedMonths(seed.userId)).toEqual(['2026-11', '2026-09']);
});

it("a task's progress counts its steps, and the time on it and on them", async () => {
  const trip = await createTask(seed.userId, {title: 'Trip'});
  const plain = await createTask(seed.userId, {title: 'Plain'});
  const bags = await createTask(seed.userId, {title: 'Bags', parentId: trip});
  await createTask(seed.userId, {title: 'Tickets', parentId: trip});
  await setTaskDone(bags, true);
  await timed('', '2026-11-02', '10:00', '11:00', trip);
  await timed('', '2026-11-02', '11:00', '11:30', bags);
  const progress = await getTaskProgress([trip, plain]);
  expect([...progress.keys()]).toEqual([trip]);
  expect(progress.get(trip)).toMatchObject({steps: 2, stepsDone: 1});
  expect(
    progress
      .get(trip)
      ?.spans.map(entry => entry.taskId)
      .sort(),
  ).toEqual([bags, trip].sort());
  expect(await getTaskProgress([])).toEqual(new Map());
});

it('reads what goals are measured by: the month itself, and enough days before it to know when a habit began', async () => {
  const taxi = await pay('Taxi', '2026-11-03T08:20:00');
  await pay('Taxi', '2026-10-31T08:20:00');
  await createRefund(taxi, {amount: 5, date: '2026-11-05', note: ''});
  await timed('Study', '2026-11-20', '09:00', '10:00');
  await timed('Study', '2026-12-01', '09:00', '10:00');
  const habit = await createHabit(seed.userId, {title: 'Read', color: '#112233'});
  await setHabitEntry(habit, '2026-10-20', {state: 'done', value: 0});
  await setHabitEntry(habit, '2026-09-20', {state: 'done', value: 0});
  await setHabitArchived(habit, true);

  const rows = await getGoalRows(seed.userId, NOVEMBER);
  expect(rows.payments.map(row => row.title)).toEqual(['Taxi']);
  expect(rows.refunds).toMatchObject([{title: 'Taxi', amount: 5}]);
  expect(rows.entries).toHaveLength(1);
  expect(rows.habits.map(one => one.title)).toEqual(['Read']);
  expect(rows.habitEntries.map(one => one.day)).toEqual(['2026-10-20']);
});
