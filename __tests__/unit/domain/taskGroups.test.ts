/** The to-do list by day (Spent, stage 4), and a task moved within a list. */
import {groupTasks, movedTo} from '../../../src/domain/taskGroups';
import {PLAIN_TASK_PLAN, type TaskData} from '../../../src/domain/time';
import type {IsoDay} from '../../../src/domain/types';

let order = 0;
const task = (title: string, plannedDay: string | null, over: Partial<TaskData> = {}): TaskData => ({
  id: title,
  userId: 'u1',
  title,
  note: '',
  categoryId: null,
  plannedDay: plannedDay as IsoDay | null,
  doneAt: null,
  sortOrder: ++order,
  ...PLAIN_TASK_PLAN,
  ...over,
});
const titles = (groups: Record<string, TaskData[]>) =>
  Object.fromEntries(Object.entries(groups).map(([key, own]) => [key, own.map(one => one.title)]));

it('every task is under one heading, a day by the clock and the rest in the order given', () => {
  // Wednesday 4 November 2026; the week runs from Monday to Sunday the 8th.
  const tasks = [
    task('evening', '2026-11-04', {startMinute: 1200}),
    task('no day b', null),
    task('no day a', null),
    task('morning', '2026-11-04', {startMinute: 480}),
    task('late', '2026-11-01'),
    task('later', '2026-11-09'),
    task('sunday', '2026-11-08'),
    task('tomorrow', '2026-11-05'),
    task('step', null, {parentId: 'late'}),
    task('done', '2026-11-04', {doneAt: 5}),
  ];
  expect(titles(groupTasks(tasks, '2026-11-04' as IsoDay, 1))).toEqual({
    late: ['late'],
    today: ['morning', 'evening'],
    tomorrow: ['tomorrow'],
    week: ['sunday'],
    later: ['later'],
    anyDay: ['no day b', 'no day a'],
    done: ['done'],
  });
});

it('on the last day of a week tomorrow is still tomorrow, and the rest is later', () => {
  const tasks = [task('monday', '2026-11-09'), task('tuesday', '2026-11-10')];
  expect(titles(groupTasks(tasks, '2026-11-08' as IsoDay, 1))).toMatchObject({
    tomorrow: ['monday'],
    week: [],
    later: ['tuesday'],
  });
});

it('moves one item, never out of the list', () => {
  expect(movedTo(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
  expect(movedTo(['a', 'b', 'c'], 2, -5)).toEqual(['c', 'a', 'b']);
  expect(movedTo(['a', 'b', 'c'], 7, 0)).toEqual(['a', 'b', 'c']);
});
