/**
 * What is pressed on the timer widget (Spent, stage 1). The app may be closed for hours: each press is
 * saved at the moment it was made, once, in order, and one that cannot be saved is kept for later.
 */
import {database} from '../../../../src/data/database/database';
import {createUser} from '../../../../src/data/services/userService';
import {createTask} from '../../../../src/data/services/taskService';
import {deleteTimeEntry, getEntriesIn, getRunningEntries, startTimer} from '../../../../src/data/services/timeService';
import {getRunningEntry} from '../../../harness/runningEntry';
import {applyTimerActions, parseTimerActions} from '../../../../src/data/services/timerActions';
import {readTimerActions, removeTimerActions} from '../../../../src/data/timerWidget';
import {clearErrorLog, getErrorLog} from '../../../../src/platform/errorLog';
import {HOUR_MS, MINUTE_MS} from '../../../../src/domain/time';

jest.mock('../../../../src/data/timerWidget', () => ({readTimerActions: jest.fn(), removeTimerActions: jest.fn()}));

/** The widget's own queue, as the phone keeps it. */
let queue: Array<Record<string, unknown>> = [];
const press = (id: string, type: 'start' | 'stop' | 'resume', at: number, over: Record<string, unknown> = {}) => ({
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

it('of several, Stop is for the one it stood beside; without a name, for the one started last', async () => {
  const work = await startTimer(user, {title: 'Work'}, {startAt: NOW - 3 * HOUR_MS});
  const call = await startTimer(user, {title: 'Call'}, {startAt: NOW - 2 * HOUR_MS});
  const tea = await startTimer(user, {title: 'Tea'}, {startAt: NOW - HOUR_MS});
  queue = [press('a', 'stop', NOW - 5 * MINUTE_MS, {entryId: call}), press('b', 'stop', NOW - MINUTE_MS)];
  await applyTimerActions();
  expect((await getRunningEntries(user)).map(({id}) => id)).toEqual([work]);
  expect((await all()).find(({id}) => id === call)?.endAt).toBe(NOW - 5 * MINUTE_MS);
  expect((await all()).find(({id}) => id === tea)?.endAt).toBe(NOW - MINUTE_MS);
  // Stopped in the app before the press was heard: the others are let be.
  queue = [press('c', 'stop', NOW, {entryId: call})];
  await applyTimerActions();
  expect((await getRunningEntries(user)).map(({id}) => id)).toEqual([work]);
});

it('Continue takes a stop back; for one that runs or is gone it does nothing', async () => {
  const walk = await startTimer(user, {title: 'Walk'}, {startAt: NOW - HOUR_MS});
  queue = [press('a', 'stop', NOW - MINUTE_MS, {entryId: walk}), press('b', 'resume', NOW, {entryId: walk})];
  await applyTimerActions();
  expect(await getRunningEntry(user)).toMatchObject({id: walk, startAt: NOW - HOUR_MS, endAt: null});
  await deleteTimeEntry(walk);
  queue = [press('c', 'resume', NOW, {entryId: walk}), press('d', 'resume', NOW)];
  await applyTimerActions();
  expect(await all()).toEqual([]);
  expect(queue).toEqual([]);
  expect(getErrorLog()).toEqual([]);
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
  const named = press('b', 'resume', NOW, {entryId: 'e1'});
  const bad = [{...good, at: 'noon'}, {...good, id: ''}, {...good, type: 'pause'}, {...named, entryId: 5}, null, 7];
  expect(parseTimerActions(JSON.stringify([good, ...bad, named]))).toEqual([good, named]);
  expect(getErrorLog().length).toBeGreaterThan(0);
  expect(parseTimerActions('{"not": "a list"}')).toEqual([]);
  expect(parseTimerActions('not json')).toEqual([]);
});
