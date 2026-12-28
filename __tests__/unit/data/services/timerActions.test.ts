/**
 * What is pressed on the timer widget (Spent, stage 1). The app may be closed for hours: each press is
 * saved at the moment it was made, once, in order, and one that cannot be saved is kept for later.
 */
import {database} from '../../../../src/data/database/database';
import {createUser} from '../../../../src/data/services/userService';
import {createTask} from '../../../../src/data/services/taskService';
import {getEntriesIn, getRunningEntry, startTimer} from '../../../../src/data/services/timeService';
import {applyTimerActions, parseTimerActions} from '../../../../src/data/services/timerActions';
import {readTimerActions, removeTimerActions} from '../../../../src/data/timerWidget';
import {clearErrorLog, getErrorLog} from '../../../../src/platform/errorLog';
import {HOUR_MS, MINUTE_MS} from '../../../../src/domain/time';

jest.mock('../../../../src/data/timerWidget', () => ({readTimerActions: jest.fn(), removeTimerActions: jest.fn()}));

/** The widget's own queue, as the phone keeps it. */
let queue: Array<Record<string, unknown>> = [];
const press = (id: string, type: 'start' | 'stop', at: number, over: Record<string, unknown> = {}) => ({
  id,
  type,
  at,
  title: '',
  taskId: '',
  categoryId: '',
  ...over,
});

const NOW = Date.now();
let user: string;
beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  user = await createUser('Me', '');
  clearErrorLog();
  queue = [];
  jest.mocked(readTimerActions).mockImplementation(() => JSON.stringify(queue));
  jest.mocked(removeTimerActions).mockImplementation(ids => {
    queue = queue.filter(one => !ids.includes(one['id'] as string)); // ids are strings in every press above
  });
});

const all = () => getEntriesIn(user, {start: NOW - 24 * HOUR_MS, end: NOW + HOUR_MS});

it('saves a start and a stop at the moments they were pressed, and empties the queue', async () => {
  queue = [press('a', 'start', NOW - HOUR_MS, {title: 'Walk'}), press('b', 'stop', NOW - 30 * MINUTE_MS)];
  await applyTimerActions();
  expect(await all()).toEqual([
    expect.objectContaining({id: 'a', title: 'Walk', startAt: NOW - HOUR_MS, endAt: NOW - 30 * MINUTE_MS}),
  ]);
  expect(queue).toEqual([]);
});

it('two calls at once save each press once', async () => {
  queue = [press('a', 'start', NOW - HOUR_MS)];
  await Promise.all([applyTimerActions(), applyTimerActions()]);
  expect(await all()).toHaveLength(1);
});

it('a stop pressed before the timer that runs now was started leaves it running', async () => {
  const id = await startTimer(user, {title: 'Later'}, {startAt: NOW - MINUTE_MS});
  queue = [press('b', 'stop', NOW - HOUR_MS)];
  await applyTimerActions();
  expect((await getRunningEntry(user))?.id).toBe(id);
});

it('starts a task from the widget, and keeps the time under its words when the task is gone', async () => {
  const task = await createTask(user, {title: 'Report'});
  queue = [press('a', 'start', NOW - HOUR_MS, {title: 'Report', taskId: task})];
  await applyTimerActions();
  expect(await getRunningEntry(user)).toMatchObject({taskId: task, title: 'Report'});
  queue = [press('b', 'start', NOW - MINUTE_MS, {title: 'Old task', taskId: 'gone'})];
  await applyTimerActions();
  expect(await getRunningEntry(user)).toMatchObject({id: 'b', taskId: null, title: 'Old task'});
});

it('a press made while the phone clock was ahead is saved as now, never in the future', async () => {
  queue = [press('a', 'start', NOW + 5 * HOUR_MS)];
  await applyTimerActions();
  expect((await getRunningEntry(user))?.startAt).toBeLessThanOrEqual(Date.now());
});

it('keeps the presses until there is someone to save them for', async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  queue = [press('a', 'start', NOW)];
  await applyTimerActions();
  expect(queue).toHaveLength(1);
});

it('leaves out a press that is not well formed, says so in the log, and keeps the good ones', () => {
  const good = press('a', 'start', NOW);
  const read = parseTimerActions(JSON.stringify([good, {...good, at: 'noon'}, {...good, id: ''}, null, 7]));
  expect(read).toEqual([good]);
  expect(getErrorLog().length).toBeGreaterThan(0);
  expect(parseTimerActions('{"not": "a list"}')).toEqual([]);
  expect(parseTimerActions('not json')).toEqual([]);
});
