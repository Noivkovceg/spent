/** The habit form's rules: what it opens with, what keeps it from being saved, what it saves. */
import {
  draftOf,
  draftProblem,
  fieldsOf,
  withKind,
  withRhythm,
  type HabitDraft,
} from '../../../../src/features/habits/habitForm';
import type {HabitData} from '../../../../src/domain/habits';
import {EVERY_DAY, NO_DAYS, WORK_DAYS} from '../../../../src/domain/weekdays';

const HABIT: HabitData = {
  id: 'h',
  userId: 'u1',
  title: 'Read',
  question: 'Did you read?',
  note: 'A chapter',
  kind: 'yesNo',
  unit: '',
  target: 1,
  targetKind: 'atLeast',
  times: 3,
  perDays: 7,
  categoryId: 'books',
  icon: 'book-open',
  color: '#9575B8',
  reminderMinute: 1260,
  reminderDays: WORK_DAYS,
  timerBy: 'title',
  timerTitle: 'Reading',
  timerMinutes: 20,
  takesMinutes: 30,
  archivedAt: null,
  sortOrder: 10,
};
const NEW = draftOf(null, '#4588BB');
/** What the form does not hold: whose it is, its place and whether it is put away. */
const APART = ['id', 'userId', 'archivedAt', 'sortOrder'];
const FIELDS = Object.fromEntries(Object.entries(HABIT).filter(([key]) => !APART.includes(key)));

it('a saved habit comes back out as it went in, whatever its rhythm', () => {
  const rhythms: Array<Partial<HabitData>> = [
    {times: 1, perDays: 1},
    {times: 3, perDays: 7},
    {times: 1, perDays: 3},
    {times: 5, perDays: 14},
    {kind: 'number', target: 2.5, unit: 'km', times: 1, perDays: 1},
    {kind: 'number', target: 10, unit: 'km', targetKind: 'atMost', times: 1, perDays: 7},
    {kind: 'number', target: 0, targetKind: 'atMost', times: 1, perDays: 30},
    {kind: 'number', target: 5, times: 1, perDays: 10},
  ];
  for (const rhythm of rhythms) {
    const habit = {...HABIT, ...rhythm};
    expect(fieldsOf(draftOf(habit, ''), 'books')).toEqual({...FIELDS, ...rhythm});
  }
});

it('a new one is a yes or no for every day, with no reminder and no timer', () => {
  expect(fieldsOf({...NEW, title: ' Walk '}, null)).toMatchObject({
    title: 'Walk',
    kind: 'yesNo',
    times: 1,
    perDays: 1,
    color: '#4588BB',
    reminderMinute: null,
    timerBy: 'none',
    takesMinutes: 0,
  });
});

it('says how often in both kinds, and never more times than there are days', () => {
  const often = (over: Partial<HabitDraft>) => {
    const {times, perDays} = fieldsOf({...NEW, target: '5', ...over}, null);
    return {times, perDays};
  };
  expect(often({rhythm: 'times', times: 5, days: 3})).toEqual({times: 3, perDays: 3});
  expect(often({rhythm: 'week', times: 9})).toEqual({times: 7, perDays: 7});
  expect(often({kind: 'number', rhythm: 'week', times: 3})).toEqual({times: 1, perDays: 7});
});

it('changing the kind keeps a rhythm both have, and falls back to every day for one they do not', () => {
  expect(withKind({...NEW, rhythm: 'week'}, 'number').rhythm).toBe('week');
  expect(withKind({...NEW, rhythm: 'times'}, 'number').rhythm).toBe('daily');
  expect(withKind({...NEW, kind: 'number', rhythm: 'month'}, 'yesNo').rhythm).toBe('daily');
});

it('a rhythm just chosen never means every day', () => {
  expect(withRhythm({times: 3, days: 2}, 'times')).toEqual({rhythm: 'times', times: 3, days: 14});
  expect(withRhythm({times: 20, days: 10}, 'times')).toEqual({rhythm: 'times', times: 20, days: 21});
  expect(withRhythm({times: 5, days: 30}, 'times')).toEqual({rhythm: 'times', times: 5, days: 30});
  expect(withRhythm({times: 9, days: 30}, 'week')).toEqual({rhythm: 'week', times: 6, days: 30});
  expect(withRhythm({times: 3, days: 2}, 'every')).toEqual({rhythm: 'every', times: 3, days: 2});
});

it('says what is missing, the first thing first', () => {
  const problem = (over: Partial<HabitDraft>, categoryId: string | null = null) =>
    draftProblem({...NEW, title: 'Read', ...over}, categoryId);
  expect(problem({})).toBeNull();
  expect(problem({title: '  '})).toBe('noTitle');
  expect(problem({kind: 'number'})).toBe('noTarget');
  expect(problem({kind: 'number', target: '0'})).toBe('noTarget');
  // None at all is a limit people set.
  expect(problem({kind: 'number', target: '0', targetKind: 'atMost'})).toBeNull();
  expect(problem({timerBy: 'category'})).toBe('noCategory');
  expect(problem({timerBy: 'category'}, 'books')).toBeNull();
  expect(problem({timerBy: 'title', timerMinutes: ''})).toBe('noMinutes');
  expect(problem({timerBy: 'title', timerMinutes: '', kind: 'number', target: '5'})).toBeNull();
  expect(problem({reminderMinute: 60, reminderDays: NO_DAYS})).toBe('noWeekday');
});

it('a habit stored with no reminder days opens with all of them', () => {
  expect(draftOf({...HABIT, reminderDays: NO_DAYS, icon: null, timerMinutes: 0, takesMinutes: 0}, '')).toMatchObject({
    reminderDays: EVERY_DAY,
    icon: 'target',
    timerMinutes: '10',
    takesMinutes: '',
  });
});
