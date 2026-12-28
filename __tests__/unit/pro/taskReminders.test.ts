/**
 * The reminders of tasks and of the monthly review (Spent, stage 4): when each comes, what it says and
 * what it opens. Real LokiJS database, the app's own words.
 */
import {createExpense, deleteAllData} from '../../harness/services';
import {seedAccounts, type AccountsSeed} from '../../harness/accountsSeed';
import {resetLocalizeMock, setMockUses24HourClock} from '../../harness/mocks/localize';
import {taskReminders} from '../../../src/pro/taskReminders';
import {createTask, setTaskDone, type TaskFields} from '../../../src/data/services/taskService';
import {updateMonthReview} from '../../../src/data/services/goalService';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
/** Wednesday 11 November 2026, noon. */
const NOW = at('2026-11-11', '12:00');

let seed: AccountsSeed;
beforeEach(async () => {
  setMockUses24HourClock(true);
  seed = await seedAccounts();
});
afterEach(resetLocalizeMock);

const task = (title: string, over: Partial<TaskFields>) => createTask(seed.userId, {title, ...over});
const plan = async (now = NOW) =>
  (await taskReminders(seed.userId, now)).map(({title, body, fireAtMs}) => ({title, body, fireAtMs}));

it('a task is reminded of before its time, in the words of that day, soonest first', async () => {
  await task('Dentist', {plannedDay: '2026-11-12', startMinute: 570, remindMinutes: 1440});
  await task('Call', {plannedDay: '2026-11-11', startMinute: 900, remindMinutes: 30});
  expect(await plan()).toEqual([
    {title: 'Call', body: 'Today at 15:00', fireAtMs: at('2026-11-11', '14:30')},
    // 9:30 today has passed.
  ]);
  expect(await plan(at('2026-11-11', '08:00'))).toEqual([
    {title: 'Dentist', body: 'Tomorrow at 09:30', fireAtMs: at('2026-11-11', '09:30')},
    {title: 'Call', body: 'Today at 15:00', fireAtMs: at('2026-11-11', '14:30')},
  ]);
});

it('a day with no time is reminded of at nine', async () => {
  await task('Rent', {plannedDay: '2026-11-13', remindMinutes: 0});
  await task('Passport', {plannedDay: '2026-11-13', remindMinutes: 1440});
  await task('Visit', {plannedDay: '2026-11-15', remindMinutes: 2880});
  await task('Flight', {plannedDay: '2026-11-16', startMinute: 600, remindMinutes: 2880});
  expect(await plan()).toEqual([
    {title: 'Passport', body: 'For tomorrow', fireAtMs: at('2026-11-12', '09:00')},
    {title: 'Rent', body: 'For today', fireAtMs: at('2026-11-13', '09:00')},
    {title: 'Visit', body: 'For Sun, Nov 15', fireAtMs: at('2026-11-13', '09:00')},
    {title: 'Flight', body: 'Mon, Nov 16 at 10:00', fireAtMs: at('2026-11-14', '10:00')},
  ]);
});

it('no reminder for what is done, has no day or asked for none; the link opens the task', async () => {
  const done = await task('Done', {plannedDay: '2026-11-13', remindMinutes: 0});
  await setTaskDone(done, true);
  await task('Some day', {});
  await task('Quiet', {plannedDay: '2026-11-13'});
  const id = await task('Loud', {plannedDay: '2026-11-13', remindMinutes: 0});
  expect(await taskReminders(seed.userId, NOW)).toEqual([
    expect.objectContaining({id: `task:${id}`, link: `zero://task?taskId=${id}`}),
  ]);
});

describe('the monthly review', () => {
  const pay = async (month: string, count: number) => {
    for (let i = 1; i <= count; i++) {
      await createExpense(seed.userId, 'Taxi', 10, '', seed.snacks, `${month}-0${i}T08:20:00`);
    }
  };

  it('is offered on the first evening after a month there is something to see in', async () => {
    await pay('2026-11', 5);
    expect(await taskReminders(seed.userId, NOW)).toEqual([
      {
        id: 'review:2026-11',
        title: 'Look back on November 2026',
        body: 'See where the month went and choose what to change in the next one.',
        fireAtMs: at('2026-12-01', '18:00'),
        link: 'zero://review?month=2026-11',
      },
    ]);
    // On that day it is the month before that is offered, until its hour has passed.
    expect(await plan(at('2026-12-01', '17:00'))).toHaveLength(1);
    expect(await plan(at('2026-12-01', '18:30'))).toEqual([]);
  });

  it('is not offered for an empty month, nor once it is finished', async () => {
    await pay('2026-11', 4);
    expect(await plan()).toEqual([]);
    await pay('2026-11', 5);
    expect(await plan()).toHaveLength(1);
    await updateMonthReview(seed.userId, '2026-11', {wentWell: 'A calm month'});
    expect(await plan()).toHaveLength(1);
    await updateMonthReview(seed.userId, '2026-11', {finishedAt: NOW});
    expect(await plan()).toEqual([]);
  });
});

it('with no user there is nothing', async () => {
  await deleteAllData();
  expect(await taskReminders('nobody', NOW)).toEqual([]);
});
