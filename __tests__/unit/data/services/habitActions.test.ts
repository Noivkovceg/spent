/**
 * What is pressed on the habits widget, and on Done under a reminder, while the app may be closed: each
 * is saved for the day it was pressed on, once, and one that cannot be saved is kept for later.
 */
import {database} from '../../../../src/data/database/database';
import {readHabitActions, removeHabitActions} from '../../../../src/data/habitWidget';
import {applyHabitActions} from '../../../../src/data/services/habitActions';
import {createHabit, getEntriesOfHabit} from '../../../../src/data/services/habitService';
import {clearErrorLog, getErrorLog} from '../../../../src/platform/errorLog';

jest.mock('../../../../src/data/habitWidget', () => ({readHabitActions: jest.fn(), removeHabitActions: jest.fn()}));

let queue: Array<Record<string, unknown>> = [];
let habit: string;
beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  habit = await createHabit('u1', {title: 'Read', color: ''});
  clearErrorLog();
  queue = [];
  jest.mocked(readHabitActions).mockImplementation(() => JSON.stringify(queue));
  jest.mocked(removeHabitActions).mockImplementation(ids => {
    queue = queue.filter(one => !ids.includes(one['id'] as string)); // ids are strings in every press here
  });
});
const press = (id: string, done: boolean, over: Record<string, unknown> = {}) => ({
  id,
  habitId: habit,
  day: '2026-12-01',
  done,
  ...over,
});

it('saves the presses in order, for their own day, and empties the queue', async () => {
  queue = [press('a', true), press('b', false), press('c', true), press('d', true, {day: '2026-12-02'})];
  expect(await applyHabitActions()).toBe(4);
  expect(await getEntriesOfHabit(habit)).toMatchObject([
    {day: '2026-12-01', state: 'done'},
    {day: '2026-12-02', state: 'done'},
  ]);
  expect(queue).toEqual([]);
});

it('two calls at once save each press once', async () => {
  queue = [press('a', true)];
  expect(await Promise.all([applyHabitActions(), applyHabitActions()])).toEqual([1, 0]);
});

it('forgets a press on a habit that is gone or asks for a number now', async () => {
  const number = await createHabit('u1', {title: 'Pages', color: '', kind: 'number', target: 20});
  queue = [press('a', true, {habitId: 'gone'}), press('b', true, {habitId: number})];
  await applyHabitActions();
  expect(queue).toEqual([]);
  expect(await getEntriesOfHabit(number)).toEqual([]);
});

it('leaves out what is no press, and says so in the log only', async () => {
  queue = [press('a', true, {day: 'soon'}), press('b', true)];
  await applyHabitActions();
  expect(await getEntriesOfHabit(habit)).toHaveLength(1);
  expect(getErrorLog()).toHaveLength(1);
  jest.mocked(readHabitActions).mockReturnValue('{');
  expect(await applyHabitActions()).toBe(0);
  jest.mocked(readHabitActions).mockReturnValue('{}');
  expect(await applyHabitActions()).toBe(0);
});

it('keeps a press that could not be saved, and the next call saves it', async () => {
  queue = [press('a', true)];
  const write = jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
  expect(await applyHabitActions()).toBe(0);
  expect(queue).toHaveLength(1);
  write.mockRestore();
  expect(await applyHabitActions()).toBe(1);
  expect(queue).toEqual([]);
});
