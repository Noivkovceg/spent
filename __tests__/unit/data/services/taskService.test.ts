/** Tasks (schema v7), on a real (LokiJS) database: what is refused, and what a change carries along. */
import {database} from '../../../../src/data/database/database';
import {createCategory} from '../../../../src/data/services/categoryService';
import {
  createTask,
  deleteTask,
  getSteps,
  getTaskById,
  getTasks,
  getTasksPlanned,
  reorderTasks,
  setTaskDone,
  updateTask,
} from '../../../../src/data/services/taskService';
import {createTimeEntry, getEntriesOfTask, getTimeEntryById} from '../../../../src/data/services/timeService';

const NOW = new Date(2026, 9, 5, 12).getTime();
const HOUR = 3_600_000;

let work: string;
beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  work = await createCategory('Work', 'u1', null, null, 'expense');
});

const titles = async (doneSince = 0) => (await getTasks('u1', doneSince)).map(task => task.title);

it('keeps what it is given, the title without its outer spaces, and goes last in the list', async () => {
  const first = await createTask('u1', {
    title: ' Report ',
    note: 'for Friday',
    categoryId: work,
    plannedDay: '2026-10-09',
  });
  await createTask('u1', {title: 'Laundry'});
  expect(await getTaskById(first)).toMatchObject({
    title: 'Report',
    note: 'for Friday',
    categoryId: work,
    plannedDay: '2026-10-09',
    doneAt: null,
  });
  expect(await titles()).toEqual(['Report', 'Laundry']);
  expect(await getTasks('someone else', 0)).toEqual([]);
});

it.each([
  ['no title', {title: '  '}, 'noTitle'],
  ['a day that does not exist', {title: 'x', plannedDay: '2026-02-30' as const}, 'notADay'],
  ["a category that is not the user's", {title: 'x', categoryId: 'nobody'}, 'notAnExpenseCategory'],
])('refuses %s, and stores nothing', async (_name, fields, rule) => {
  await expect(createTask('u1', fields)).rejects.toMatchObject({rule});
  expect(await titles()).toEqual([]);
});

it('a new name and category reach the time already spent on it', async () => {
  const task = await createTask('u1', {title: 'Report'});
  const entry = await createTimeEntry('u1', {taskId: task, startAt: NOW - HOUR, endAt: NOW}, NOW);
  await updateTask(task, {title: 'Yearly report', categoryId: work});
  expect(await getTimeEntryById(entry)).toMatchObject({title: 'Yearly report', categoryId: work, taskId: task});
  // Only the note changed: the entry keeps what it says.
  await updateTask(task, {note: 'two pages'});
  expect(await getTimeEntryById(entry)).toMatchObject({title: 'Yearly report', categoryId: work});
});

it('ticked off, it is listed for the day it was done and then no more; opened again, it is back', async () => {
  const task = await createTask('u1', {title: 'Report'});
  await setTaskDone(task, true, NOW);
  expect(await titles(NOW - HOUR)).toEqual(['Report']);
  expect(await titles(NOW + HOUR)).toEqual([]);
  await setTaskDone(task, false);
  expect(await titles(NOW + HOUR)).toEqual(['Report']);
});

it('deleted, it leaves the time spent on it, under its own name', async () => {
  const task = await createTask('u1', {title: 'Report'});
  const entry = await createTimeEntry('u1', {taskId: task, startAt: NOW - HOUR, endAt: NOW}, NOW);
  await deleteTask(task);
  expect(await getTaskById(task)).toBeNull();
  expect(await getEntriesOfTask(task)).toEqual([]);
  expect(await getTimeEntryById(entry)).toMatchObject({title: 'Report', taskId: null});
});

describe('a repeating task (v8)', () => {
  const water = {
    title: 'Water',
    plannedDay: '2026-10-05',
    repeatEvery: 1,
    repeatUnit: 'day',
    startMinute: 480,
  } as const;
  const listed = async () =>
    (await getTasks('u1', 0)).map(task => `${task.title} ${task.plannedDay} ${task.doneAt}`).sort();

  it('makes its next round when it is ticked off, its steps open again, and takes it back when opened again', async () => {
    const id = await createTask('u1', water);
    const step = await createTask('u1', {title: 'Balcony', parentId: id});
    await setTaskDone(step, true, NOW);
    await setTaskDone(id, true, NOW);
    // Ticked twice: still one next round.
    await setTaskDone(id, true, NOW);
    expect(await listed()).toEqual([
      `Balcony null ${NOW}`,
      'Balcony null null',
      `Water 2026-10-05 ${NOW}`,
      'Water 2026-10-06 null',
    ]);
    const next = (await getTasks('u1', NOW + HOUR)).find(task => task.title === 'Water');
    expect(next).toMatchObject({startMinute: 480, repeatEvery: 1, repeatUnit: 'day'});
    expect(await getSteps(next?.id ?? '')).toMatchObject([{title: 'Balcony', doneAt: null}]);
    await setTaskDone(id, false);
    expect(await listed()).toEqual([`Balcony null ${NOW}`, 'Water 2026-10-05 null']);
  });

  it('a next round somebody has spent time on is not taken back', async () => {
    const id = await createTask('u1', water);
    await setTaskDone(id, true, NOW);
    const next = (await getTasks('u1', NOW + HOUR))[0]?.id ?? '';
    await createTimeEntry('u1', {taskId: next, startAt: NOW - HOUR, endAt: NOW}, NOW);
    await setTaskDone(id, false);
    expect(await getTaskById(next)).not.toBeNull();
  });
});

it('a step belongs to a task and has none of its own; deleted with it, its time stays', async () => {
  const id = await createTask('u1', {title: 'Move house'});
  const step = await createTask('u1', {title: 'Boxes', parentId: id});
  await expect(createTask('u1', {title: 'Tape', parentId: step})).rejects.toMatchObject({rule: 'notATask'});
  const entry = await createTimeEntry('u1', {taskId: step, startAt: NOW - HOUR, endAt: NOW}, NOW);
  await deleteTask(id);
  expect(await titles()).toEqual([]);
  expect(await getTimeEntryById(entry)).toMatchObject({title: 'Boxes', taskId: null});
});

it('reordering deals the same places out again, and the planned days are found by their range', async () => {
  const [a, b, c] = [
    await createTask('u1', {title: 'A', plannedDay: '2026-10-05'}),
    await createTask('u1', {title: 'B', plannedDay: '2026-10-09'}),
    await createTask('u1', {title: 'C'}),
  ];
  await reorderTasks([b, a]);
  expect(await titles()).toEqual(['B', 'A', 'C']);
  expect(c).not.toBe('');
  expect((await getTasksPlanned('u1', '2026-10-05', '2026-10-08')).map(task => task.title)).toEqual(['A']);
});
