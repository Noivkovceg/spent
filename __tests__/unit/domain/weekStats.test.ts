/** This week next to the last one, for the stats widgets (Spent). A Friday, in a week that begins on Monday. */
import type {HabitData, HabitEntryData} from '../../../src/domain/habits';
import {DEFAULT_MONTH_START_DAY} from '../../../src/domain/period';
import type {TimeEntryData} from '../../../src/domain/time';
import {reportPeriod} from '../../../src/domain/timeReport';
import {weekStats, type WeekStatRows} from '../../../src/domain/weekStats';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const TODAY = '2026-11-06' as const;
const HOUR = 3_600_000;
const NONE: WeekStatRows = {payments: [], refunds: [], entries: [], habits: [], habitEntries: []};

const stats = (rows: Partial<WeekStatRows>) =>
  weekStats(
    {...NONE, ...rows},
    {
      report: reportPeriod('week', 0, TODAY, {weekOffset: 1, monthStartDay: DEFAULT_MONTH_START_DAY}),
      today: TODAY,
      now: at(TODAY, '12:00'),
      weekOffset: 1,
    },
  );

const paid = (date: string, amount: number, category = 'Taxi') => ({date, amount, category});
const timed = (title: string, startAt: number, endAt: number | null): TimeEntryData => ({
  id: `${title} ${startAt}`,
  userId: 'me',
  title,
  categoryId: null,
  taskId: null,
  startAt,
  endAt,
});

it('a week with nothing in it is seven empty days, with nothing to stand next to', () => {
  const {week, spent, ms, done} = stats({});
  expect([week.start, week.next]).toEqual(['2026-11-02', '2026-11-09']);
  for (const part of [spent, ms, done]) {
    expect(part.days).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(part.before).toBeNull();
  }
  expect([spent.top, ms.top, done.habits]).toEqual([[], [], []]);
});

it('spending is less what came back, by day and by category, with last week added up day after day', () => {
  const {spent} = stats({
    payments: [
      paid('2026-11-02T09:00:00', 40),
      paid('2026-11-06T09:00:00', 60),
      paid('2026-11-06T10:00:00', 25, 'Food'),
      paid('2026-11-05T10:00:00', 10, 'Books'),
      paid('2026-10-26T10:00:00', 30),
      paid('2026-10-28T10:00:00', 20),
      // The week before last is nobody's here.
      paid('2026-10-25T10:00:00', 999),
    ],
    refunds: [paid('2026-11-06T11:00:00', 15), paid('2026-11-06T11:00:00', 10, 'Books')],
  });
  expect(spent.days).toEqual([40, 0, 0, 10, 60, 0, 0]);
  expect(spent.before).toEqual([30, 30, 50, 50, 50, 50, 50]);
  // The books were given back whole: they are not among what the money went on.
  expect(spent.top).toEqual([
    {title: 'Taxi', amount: 85},
    {title: 'Food', amount: 25},
  ]);
});

it('names no more than five', () => {
  const names = ['a', 'b', 'c', 'd', 'e', 'f'];
  const {spent} = stats({payments: names.map((name, i) => paid('2026-11-03T09:00:00', i + 1, name))});
  expect(spent.top.map(({title}) => title)).toEqual(['f', 'e', 'd', 'c', 'b']);
});

it('time is what the clock counts: a night belongs to both days, a running timer until now, no hour twice', () => {
  const {ms} = stats({
    entries: [
      timed('Work', at('2026-11-02', '23:00'), at('2026-11-03', '01:00')),
      timed('Music', at('2026-11-03', '00:00'), at('2026-11-03', '01:00')),
      timed('', at(TODAY, '09:00'), at(TODAY, '10:00')),
      timed('Work', at(TODAY, '11:00'), null),
      timed('Work', at('2026-10-27', '22:00'), at('2026-10-28', '02:00')),
    ],
  });
  expect(ms.days).toEqual([HOUR, HOUR, 0, 0, 2 * HOUR, 0, 0]);
  expect(ms.before).toEqual([0, 2 * HOUR, 4 * HOUR, 4 * HOUR, 4 * HOUR, 4 * HOUR, 4 * HOUR]);
  // The hour with no name is in the total, and not among the names.
  expect(ms.top.map(({title}) => title)).toEqual(['Work', 'Music']);
  expect(ms.top[0]?.amount).toBeGreaterThan(ms.top[1]?.amount ?? 0);
});

const habit = (id: string, title: string): HabitData => ({
  id,
  userId: 'me',
  title,
  question: '',
  note: '',
  kind: 'yesNo',
  unit: '',
  target: 0,
  targetKind: 'atLeast',
  times: 1,
  perDays: 1,
  categoryId: null,
  icon: null,
  color: '#4588BB',
  reminderMinute: null,
  reminderDays: 127,
  timerBy: 'none',
  timerTitle: '',
  timerMinutes: 0,
  takesMinutes: 0,
  archivedAt: null,
  sortOrder: 0,
});
const ticked = (habitId: string, day: HabitEntryData['day']): HabitEntryData => ({
  id: `${habitId} ${day}`,
  habitId,
  day,
  state: 'done',
  value: 1,
  source: 'hand',
  note: '',
});

it('habits are counted by the days they were done, today apart: a tick on the widget changes that one', () => {
  const {done} = stats({
    habits: [habit('read', 'Read'), habit('walk', 'Walk'), habit('rest', 'Rest')],
    habitEntries: [
      ticked('read', '2026-11-02'),
      ticked('walk', '2026-11-02'),
      ticked('walk', '2026-11-04'),
      ticked('walk', TODAY),
      ticked('read', '2026-10-27'),
      ticked('read', '2026-10-29'),
    ],
  });
  expect(done.days).toEqual([2, 0, 1, 0, 1, 0, 0]);
  expect(done.before).toEqual([0, 1, 1, 2, 2, 2, 2]);
  expect(done.habits).toEqual([
    {id: 'walk', title: 'Walk', earlier: 2, doneToday: true},
    {id: 'read', title: 'Read', earlier: 1, doneToday: false},
    {id: 'rest', title: 'Rest', earlier: 0, doneToday: false},
  ]);
});
