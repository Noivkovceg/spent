/**
 * The timer and the time spent (schema v7), on a real (LokiJS) database. Any number of timers run at once;
 * an impossible time is refused; an expense paid while a timer runs belongs to it.
 */
import {database} from '../../../../src/data/database/database';
import {createCategory} from '../../../../src/data/services/categoryService';
import * as expenseService from '../../../../src/data/services/expenseService';
import {createExpense, getExpenseById, updateExpenseById} from '../../../../src/data/services/expenseService';
import {createTask} from '../../../../src/data/services/taskService';
import {
  brokenTimeRule,
  createTimeEntry,
  deleteTimeEntry,
  findCategoryIdForTimeTitle,
  getEntriesIn,
  getExpensesOfEntries,
  getRecentCategoryIds,
  getRecentTitles,
  getRunningEntries,
  getTimeEntryById,
  resumeTimer,
  startSameAgain,
  startTimer,
  stopTimer,
  updateTimeEntry,
} from '../../../../src/data/services/timeService';
import {getRunningEntry} from '../../../harness/runningEntry';
import {daySpan, HOUR_MS, MAX_ENTRY_MS, MINUTE_MS} from '../../../../src/domain/time';

const NOW = new Date(2026, 9, 5, 12).getTime();

let food: string;
beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  food = await createCategory('Food', 'u1', null, null, 'expense');
});

const start = (subject: Parameters<typeof startTimer>[1], at = NOW) =>
  startTimer('u1', subject, {startAt: at, now: at});

describe('the timer', () => {
  it('starts without a name and stops with its times', async () => {
    const id = await start({});
    expect(await getRunningEntry('u1')).toMatchObject({id, title: '', startAt: NOW, endAt: null});
    expect(await stopTimer('u1', NOW + HOUR_MS)).toMatchObject({id, startAt: NOW, endAt: NOW + HOUR_MS});
    expect(await getRunningEntry('u1')).toBeNull();
    expect(await stopTimer('u1')).toBeNull();
  });

  it('starting another leaves the first running, however many there are', async () => {
    const work = await start({title: 'Work'});
    const call = await start({title: 'Call'}, NOW + MINUTE_MS);
    const unnamed = await start({}, NOW + 2 * MINUTE_MS);
    const another = await start({}, NOW + 3 * MINUTE_MS); // two with no name are two things
    const running = async () => (await getRunningEntries('u1')).map(entry => entry.id);
    expect(await running()).toEqual([another, unnamed, call, work]);
    // Stop is for the one started last, or for the one it names.
    expect((await stopTimer('u1', NOW + HOUR_MS))?.id).toBe(another);
    expect((await stopTimer('u1', NOW + HOUR_MS, call))?.id).toBe(call);
    expect(await running()).toEqual([unnamed, work]);
    expect(await stopTimer('u1', NOW + HOUR_MS, call)).toBeNull();
  });

  it('what runs already is not started a second time, whether by its task or its words', async () => {
    const task = await createTask('u1', {title: 'Groceries'});
    const first = await start({taskId: task});
    expect(await start({taskId: task}, NOW + MINUTE_MS)).toBe(first);
    expect(await start({title: ' groceries '}, NOW + MINUTE_MS)).toBe(first);
    expect(await getRunningEntries('u1')).toHaveLength(1);
    await stopTimer('u1', NOW + HOUR_MS);
    expect(await start({taskId: task}, NOW + 2 * HOUR_MS)).not.toBe(first);
  });

  it("takes a task's name and category", async () => {
    const task = await createTask('u1', {title: 'Groceries', categoryId: food});
    await start({taskId: task});
    expect(await getRunningEntry('u1')).toMatchObject({taskId: task, title: 'Groceries', categoryId: food});
  });

  it('saves a press on the widget once, however often it is heard', async () => {
    await startTimer('u1', {title: 'Walk'}, {id: 'press-1', startAt: NOW, now: NOW});
    await stopTimer('u1', NOW + MINUTE_MS);
    await startTimer('u1', {title: 'Walk'}, {id: 'press-1', startAt: NOW, now: NOW});
    expect(await getRunningEntry('u1')).toBeNull();
    expect(await getEntriesIn('u1', daySpan('2026-10-05'))).toHaveLength(1);
  });

  it('keeps running after a stop taken back, whatever was started since', async () => {
    const first = await start({title: 'Cooking'});
    await stopTimer('u1', NOW + MINUTE_MS);
    const second = await start({title: 'Eating'}, NOW + 2 * MINUTE_MS);
    await resumeTimer(first);
    expect((await getRunningEntries('u1')).map(entry => entry.id)).toEqual([second, first]);
    expect(await getTimeEntryById(first)).toMatchObject({startAt: NOW, endAt: null});
  });

  it('goes on from now with something finished, also when its task or category is gone', async () => {
    const task = await createTask('u1', {title: 'Groceries', categoryId: food});
    const id = await start({taskId: task});
    await stopTimer('u1', NOW + HOUR_MS, id);
    const done = (await getTimeEntryById(id))!;
    const before = Date.now();
    const again = await startSameAgain('u1', done);
    expect(again).not.toBe(id);
    expect(await getRunningEntry('u1')).toMatchObject({id: again, taskId: task, title: 'Groceries', categoryId: food});
    expect((await getRunningEntry('u1'))?.startAt).toBeGreaterThanOrEqual(before);
    expect((await getTimeEntryById(id))?.endAt).toBe(NOW + HOUR_MS);
    await stopTimer('u1');
    await startSameAgain('u1', {...done, taskId: 'gone'});
    expect(await getRunningEntry('u1')).toMatchObject({taskId: null, title: 'Groceries', categoryId: null});
  });

  it('going on with something fails as any write does', async () => {
    const entry = (await getTimeEntryById(await start({title: 'Walk'})))!;
    jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
    await expect(startSameAgain('u1', entry)).rejects.toThrow('disk full');
    jest.restoreAllMocks();
  });

  it('is stopped no later than an entry may last, when it was forgotten', async () => {
    await start({title: 'Forgotten'});
    expect((await stopTimer('u1', NOW + 30 * 24 * HOUR_MS))?.endAt).toBe(NOW + MAX_ENTRY_MS);
  });
});

it.each([
  ['a start that has not come yet', NOW + HOUR_MS, null, 'inFuture'],
  ['an end that has not come yet', NOW, NOW + HOUR_MS, 'inFuture'],
  ['an end before the start', NOW - HOUR_MS, NOW - 2 * HOUR_MS, 'endBeforeStart'],
  ['an end at the start', NOW, NOW, 'endBeforeStart'],
  ['more than a week', NOW - MAX_ENTRY_MS - MINUTE_MS, NOW, 'tooLong'],
  ['nothing about an hour ago', NOW - HOUR_MS, NOW, null],
  ['nothing about a timer left running for weeks: it can still be corrected', NOW - 3 * MAX_ENTRY_MS, null, null],
] as const)('refuses %s', (_name, startAt, endAt, rule) => {
  expect(brokenTimeRule(startAt, endAt, NOW)).toBe(rule);
});

describe('time typed in or corrected', () => {
  /** What expenses with these very titles were given. Their lookup is SQL, which only SQLite runs (__tests__/sqlite/titleHistory). */
  const paidFor = (known: Record<string, string>) =>
    jest
      .spyOn(expenseService, 'findCategoryIdForTitle')
      .mockImplementation(async (_user, title) => known[title] ?? null);
  afterEach(() => jest.restoreAllMocks());

  const add = (title: string, from: number, to: number, categoryId: string | null = null) =>
    createTimeEntry('u1', {title, categoryId, startAt: from, endAt: to}, NOW);

  it('changes both times, and stores nothing impossible', async () => {
    const id = await add('Walk', NOW - HOUR_MS, NOW);
    await updateTimeEntry(id, {startAt: NOW - 2 * HOUR_MS, endAt: NOW - HOUR_MS}, NOW);
    expect(await getTimeEntryById(id)).toMatchObject({startAt: NOW - 2 * HOUR_MS, endAt: NOW - HOUR_MS, title: 'Walk'});
    await expect(updateTimeEntry(id, {endAt: NOW - 3 * HOUR_MS}, NOW)).rejects.toMatchObject({rule: 'endBeforeStart'});
    expect((await getTimeEntryById(id))?.endAt).toBe(NOW - HOUR_MS);
  });

  it('names a running timer without stopping it', async () => {
    const id = await start({});
    await updateTimeEntry(id, {title: 'Cooking', categoryId: food}, NOW + MINUTE_MS);
    expect(await getRunningEntry('u1')).toMatchObject({id, title: 'Cooking', categoryId: food, endAt: null});
  });

  it("refuses another user's task and a category that is not one", async () => {
    await expect(start({taskId: 'nobody'})).rejects.toMatchObject({rule: 'notATask'});
    await expect(add('Walk', NOW - HOUR_MS, NOW, 'nobody')).rejects.toMatchObject({rule: 'notAnExpenseCategory'});
    expect(await getEntriesIn('u1', daySpan('2026-10-05'))).toEqual([]);
  });

  it('a day lists what reaches into it, from the evening before too, oldest first', async () => {
    const midnight = daySpan('2026-10-05').start;
    await add('Lunch', NOW - HOUR_MS, NOW);
    await add('Sleep', midnight - 2 * HOUR_MS, midnight + 6 * HOUR_MS);
    await add('Evening', midnight - 5 * HOUR_MS, midnight);
    expect((await getEntriesIn('u1', daySpan('2026-10-05'))).map(entry => entry.title)).toEqual(['Sleep', 'Lunch']);
  });

  it('offers what was done lately, newest first, each once', async () => {
    await add('Walk', NOW - 5 * HOUR_MS, NOW - 4 * HOUR_MS);
    await add('Cooking', NOW - 3 * HOUR_MS, NOW - 2 * HOUR_MS, food);
    await add('walk', NOW - 2 * HOUR_MS, NOW - HOUR_MS);
    await add('', NOW - HOUR_MS, NOW);
    expect(await getRecentTitles('u1', 5)).toEqual([
      {title: 'walk', categoryId: null, taskId: null},
      {title: 'Cooking', categoryId: food, taskId: null},
    ]);
    expect(await getRecentTitles('u1', 1)).toHaveLength(1);
    expect(await getRecentCategoryIds('u1')).toEqual([food]);
  });

  it('remembers the category a title was given', async () => {
    await add('Cooking', NOW - HOUR_MS, NOW, food);
    expect(await findCategoryIdForTimeTitle('u1', ' cooking')).toBe(food);
    expect(await findCategoryIdForTimeTitle('u1', '  ')).toBeNull();
    paidFor({});
    expect(await findCategoryIdForTimeTitle('u1', 'Cooking soup')).toBe(food);
    expect(await findCategoryIdForTimeTitle('u1', 'Letters')).toBeNull();
  });

  it('the same title on an expense goes before one that is only like it on a timer', async () => {
    const home = await createCategory('Home', 'u1', null, null, 'expense');
    await add('Такси домой', NOW - HOUR_MS, NOW, home);
    paidFor({такси: food});
    expect(await findCategoryIdForTimeTitle('u1', 'такси')).toBe(food);
    expect(await findCategoryIdForTimeTitle('u1', 'ТАКСИ ДОМОЙ')).toBe(home);
  });
});

describe('what was paid during it', () => {
  // Only an expense dated today is tied by itself: the test's day is today here.
  beforeEach(() => {
    jest.useFakeTimers({
      now: NOW + HOUR_MS,
      doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'nextTick', 'queueMicrotask'],
    });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const pay = (title: string, clock: string, link?: {timeEntryId: string | null}) =>
    createExpense('u1', title, 20, '', food, `2026-10-05T${clock}`, link);

  it('an expense belongs to the timer it was paid during, and not to one that was over', async () => {
    await createTimeEntry('u1', {title: 'Walk', startAt: NOW - HOUR_MS, endAt: NOW - 30 * MINUTE_MS}, NOW);
    const ride = await start({title: 'Taxi'});
    const during = await pay('Fare', '12:10:00');
    const before = await pay('Coffee', '11:45:00');
    expect((await getExpenseById(during))?.timeEntryId).toBe(ride);
    expect((await getExpenseById(before))?.timeEntryId).toBeNull();
    expect(await getExpensesOfEntries([ride])).toEqual([{id: during, entryId: ride, title: 'Fare', amount: 20}]);
    expect(await getExpensesOfEntries([])).toEqual([]);
  });

  it('one written down for another day is tied to nothing', async () => {
    await start({title: 'Work'}, NOW - 24 * HOUR_MS);
    const late = await createExpense('u1', 'Fare', 20, '', food, '2026-10-04T12:30:00');
    expect((await getExpenseById(late))?.timeEntryId).toBeNull();
  });

  it('can be tied to another time, or to none', async () => {
    const ride = await start({title: 'Taxi'});
    const untied = await pay('Fare', '12:10:00', {timeEntryId: null});
    expect((await getExpenseById(untied))?.timeEntryId).toBeNull();
    const change = (entryId: string | null) =>
      updateExpenseById(untied, undefined, undefined, undefined, undefined, undefined, undefined, entryId);
    await change(ride);
    expect((await getExpenseById(untied))?.timeEntryId).toBe(ride);
    await change(null);
    expect((await getExpenseById(untied))?.timeEntryId).toBeNull();
  });

  it('stays when that time is deleted', async () => {
    const ride = await start({title: 'Taxi'});
    const fare = await pay('Fare', '12:10:00');
    await deleteTimeEntry(ride);
    expect(await getTimeEntryById(ride)).toBeNull();
    expect(await getExpenseById(fare)).toMatchObject({title: 'Fare', timeEntryId: null});
  });
});
