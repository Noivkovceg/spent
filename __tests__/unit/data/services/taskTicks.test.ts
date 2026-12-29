/**
 * The tasks ticked on the home screen while the app may be closed: each is saved once, as done when it was
 * pressed, and one that cannot be saved is kept for later.
 */
import {database} from '../../../../src/data/database/database';
import {readTaskTicks, removeTaskTicks} from '../../../../src/data/boards';
import {createTask, deleteTask, getTaskById, getTasks} from '../../../../src/data/services/taskService';
import {applyTaskTicks} from '../../../../src/data/services/taskTicks';
import {clearErrorLog, getErrorLog} from '../../../../src/platform/errorLog';

jest.mock('../../../../src/data/boards', () => ({readTaskTicks: jest.fn(), removeTaskTicks: jest.fn()}));

const PRESSED = new Date('2026-12-01T23:50:00').getTime();
let queue: Array<Record<string, unknown>> = [];
let task: string;
beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  task = await createTask('u1', {title: 'Water the plants'});
  clearErrorLog();
  queue = [];
  jest.mocked(readTaskTicks).mockImplementation(() => JSON.stringify(queue));
  jest.mocked(removeTaskTicks).mockImplementation(ids => {
    queue = queue.filter(one => !ids.includes(one['id'] as string)); // ids are strings in every tick here
  });
});
const tick = (id: string, done: boolean, over: Record<string, unknown> = {}) => ({
  id,
  taskId: task,
  done,
  at: PRESSED,
  ...over,
});

it('saves the ticks in order, done when they were pressed, and empties the queue', async () => {
  queue = [tick('a', true), tick('b', false), tick('c', true)];
  expect(await applyTaskTicks()).toBe(3);
  expect(await getTaskById(task)).toMatchObject({doneAt: PRESSED});
  expect(queue).toEqual([]);
});

it('makes the next round of a task that repeats, once, though two calls come at once', async () => {
  const plants = await createTask('u1', {title: 'Bins', plannedDay: '2026-12-01', repeatUnit: 'day', repeatEvery: 7});
  queue = [tick('a', true, {taskId: plants})];
  expect(await Promise.all([applyTaskTicks(), applyTaskTicks()])).toEqual([1, 0]);
  const bins = (await getTasks('u1', 0)).filter(({title}) => title === 'Bins');
  expect(bins.map(({plannedDay, doneAt}) => [plannedDay, doneAt])).toEqual(
    expect.arrayContaining([
      ['2026-12-01', PRESSED],
      ['2026-12-08', null],
    ]),
  );
  expect(bins).toHaveLength(2);
});

it('never dates one in the future, and forgets one whose task is gone', async () => {
  const gone = await createTask('u1', {title: 'Gone'});
  await deleteTask(gone);
  queue = [tick('a', true, {taskId: gone}), tick('b', true, {at: Date.now() + 86_400_000})];
  expect(await applyTaskTicks()).toBe(2);
  expect((await getTaskById(task))?.doneAt).toBeLessThanOrEqual(Date.now());
  expect(queue).toEqual([]);
});

it('leaves out what is no tick, and says so in the log only', async () => {
  queue = [tick('a', true, {at: 'soon'}), tick('b', true)];
  await applyTaskTicks();
  expect(await getTaskById(task)).toMatchObject({doneAt: PRESSED});
  expect(getErrorLog()).toHaveLength(1);
  jest.mocked(readTaskTicks).mockReturnValue('{');
  expect(await applyTaskTicks()).toBe(0);
  jest.mocked(readTaskTicks).mockReturnValue('{}');
  expect(await applyTaskTicks()).toBe(0);
});

it('keeps a tick that could not be saved, and the next call saves it', async () => {
  queue = [tick('a', true)];
  const write = jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
  expect(await applyTaskTicks()).toBe(0);
  expect(queue).toHaveLength(1);
  write.mockRestore();
  expect(await applyTaskTicks()).toBe(1);
  expect(queue).toEqual([]);
});
