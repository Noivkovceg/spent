/** Free stretches of a day, and what small thing to offer for one. */
import {fitIdea, freeStretches, freeTimeIdeas} from '../../../src/domain/freeTime';
import {shiftIsoDay} from '../../../src/domain/dates';
import type {HabitData, HabitEntryData} from '../../../src/domain/habits';
import {MINUTE_MS, PLAIN_TASK_PLAN, type TaskData} from '../../../src/domain/time';

const DAY = '2026-10-05' as const;
const at = (clock: string): number => new Date(`${DAY}T${clock}:00`).getTime();
const span = (from: string, to: string) => ({start: at(from), end: at(to)});
const clock = (moment: number): string => new Date(moment).toTimeString().slice(0, 5);
const read = (busy: Array<{start: number; end: number}>, from = '00:00', least = 30): string[] =>
  freeStretches(DAY, busy, at(from), least * MINUTE_MS).map(free => `${clock(free.start)}-${clock(free.end)}`);

const habit = (id: string, over: Partial<HabitData> = {}): HabitData => ({
  id,
  userId: 'u1',
  title: id,
  question: '',
  note: '',
  kind: 'yesNo',
  unit: '',
  target: 1,
  targetKind: 'atLeast',
  times: 1,
  perDays: 1,
  categoryId: null,
  icon: null,
  color: '#335577',
  reminderMinute: null,
  reminderDays: 127,
  timerBy: 'none',
  timerTitle: '',
  timerMinutes: 0,
  takesMinutes: 20,
  archivedAt: null,
  sortOrder: 0,
  ...over,
});
const entry = (habitId: string, day: HabitEntryData['day'], over: Partial<HabitEntryData> = {}): HabitEntryData => ({
  id: `${habitId} ${day}`,
  habitId,
  day,
  state: 'done',
  value: 1,
  source: 'hand',
  note: '',
  ...over,
});
const task = (id: string, over: Partial<TaskData> = {}): TaskData => ({
  id,
  userId: 'u1',
  title: id,
  note: '',
  categoryId: null,
  plannedDay: null,
  doneAt: null,
  sortOrder: 0,
  ...PLAIN_TASK_PLAN,
  ...over,
});
const sinceOf = (perDays: number) => shiftIsoDay(DAY, 1 - perDays);
const ideas = (habits: HabitData[], entries: HabitEntryData[], tasks: TaskData[] = []): string[] =>
  freeTimeIdeas(habits, entries, tasks, DAY, sinceOf).map(idea =>
    idea.kind === 'habit' ? `habit ${idea.habit.id}` : `task ${idea.task.id}`,
  );

describe('free stretches', () => {
  it('are the waking hours less all that takes time, whatever order it came in', () => {
    expect(read([span('13:00', '14:00'), span('09:00', '12:00'), span('09:30', '10:00')])).toEqual([
      '07:00-09:00',
      '12:00-13:00',
      '14:00-22:00',
    ]);
  });

  it('start at now, and those too short to use are left out', () => {
    expect(read([span('13:00', '14:00'), span('14:20', '21:00')], '12:45')).toEqual(['21:00-22:00']);
    expect(read([], '22:30')).toEqual([]);
    expect(read([span('00:00', '23:00')])).toEqual([]);
  });
});

describe('ideas for it', () => {
  it('offer a habit still owed that says how long it takes, and no other', () => {
    expect(
      ideas(
        [
          habit('read'),
          habit('done today'),
          habit('no length', {takesMinutes: 0}),
          habit('less sugar', {targetKind: 'atMost'}),
        ],
        [entry('done today', DAY)],
      ),
    ).toEqual(['habit read']);
  });

  it('leave a habit alone that was skipped today or kept often enough this week', () => {
    const run = habit('run', {times: 2, perDays: 7});
    expect(ideas([run], [entry('run', DAY, {state: 'skipped'})])).toEqual([]);
    expect(ideas([run], [entry('run', '2026-10-04'), entry('run', '2026-10-02')])).toEqual([]);
    expect(ideas([run], [entry('run', '2026-10-04'), entry('run', '2026-09-27')])).toEqual(['habit run']);
  });

  it('then the open tasks of no day, starred ones first; a step of another task is not one', () => {
    expect(
      ideas(
        [habit('read')],
        [],
        [
          task('b', {sortOrder: 2}),
          task('a', {sortOrder: 1}),
          task('star', {sortOrder: 9, starred: true}),
          task('planned', {plannedDay: DAY}),
          task('done', {doneAt: 1}),
          task('step', {parentId: 'a'}),
        ],
      ),
    ).toEqual(['habit read', 'task star', 'task a', 'task b']);
  });

  it('take the first that fits, in the earliest stretch it fits in', () => {
    const list = freeTimeIdeas([habit('long', {takesMinutes: 90})], [], [task('hour', {minutes: 60})], DAY, sinceOf);
    const free = [span('12:00', '12:45'), span('15:00', '16:00')];
    expect(fitIdea(list, free)).toMatchObject({idea: {kind: 'task'}, free: {start: at('15:00')}});
    expect(fitIdea(list, [span('09:00', '11:00')])).toMatchObject({idea: {kind: 'habit'}});
    expect(fitIdea(list, [span('12:00', '12:30')])).toBeNull();
    // A task that says no length is tried in half an hour.
    expect(fitIdea(freeTimeIdeas([], [], [task('any')], DAY, sinceOf), [span('12:00', '12:30')])).not.toBeNull();
  });
});
