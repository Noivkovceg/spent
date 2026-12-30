/** One figure of Stats by itself, over days, on each day and on each weekday. */
import {
  besideFigure,
  FIGURES,
  figureApps,
  figureDays,
  figureOver,
  figureRows,
  figureWeekdays,
  longestEntries,
  topDays,
  unitOf,
  type Figure,
  type FigureRows,
} from '../../../src/domain/figures';
import {daysOf} from '../../../src/domain/period';
import {HOUR_MS, MINUTE_MS, type TimeEntryData} from '../../../src/domain/time';
import type {IsoDay} from '../../../src/domain/types';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const TODAY: IsoDay = '2026-11-06';
const NOW = at(TODAY, '12:00');
// Sunday to Saturday; Saturday is still to come.
const WEEK = daysOf({start: '2026-11-01', next: '2026-11-08'});

const pay = (date: string, amount: number, recurringId: string | null = null) => ({
  title: 'Bread',
  amount,
  categoryId: 'food',
  date,
  recurringId,
});
const did = (day: string, from: string, to: string): TimeEntryData => ({
  id: `${day} ${from}`,
  userId: 'u1',
  taskId: null,
  title: 'Work',
  categoryId: null,
  startAt: at(day, from),
  endAt: at(day, to),
});
const used = (day: IsoDay, unlocks: number, ...times: Array<[string, string]>) => {
  const spans = times.map(([from, to]) => ({start: at(day, from), end: at(day, to)}));
  const ms = spans.reduce((sum, {start, end}) => sum + end - start, 0);
  return {day, ms, unlocks, spans, apps: [{app: 'maps', name: 'Maps', ms, opens: 1, spans}]};
};

const rows: FigureRows = {
  payments: [
    pay('2026-11-02T09:00:00', 10),
    pay('2026-11-02T10:00:00', 30),
    pay('2026-11-04T10:00:00', 20),
    pay('2026-11-05', 900, 'rent'),
  ],
  refunds: [],
  entries: [
    did('2026-11-02', '09:00', '12:00'),
    did('2026-11-04', '09:00', '10:00'),
    did('2026-11-04', '11:00', '11:30'),
  ],
  habits: [],
  habitEntries: [],
  screen: [
    used('2026-11-02', 10, ['07:00', '08:00'], ['22:00', '23:00']),
    used('2026-11-03', 20, ['08:00', '08:30'], ['21:00', '21:30']),
    used('2026-11-04', 30, ['09:00', '11:00']),
  ],
  incomes: [{id: 'i1', note: 'Salary', categoryId: 'job', amount: 500, date: '2026-11-03'}],
};
const over = (figure: Figure): number | null => figureOver(figure, rows, WEEK, TODAY, NOW);
const byDay = (figure: Figure): Array<number | null> =>
  figureDays(figure, rows, WEEK, TODAY, NOW).map(({value}) => value);

it('says over a week what the tiles of Stats say', () => {
  expect(over('payments')).toBe(4);
  expect(over('usual')).toBe(20); // the rent is nobody's choice
  expect(over('emptyDays')).toBe(3); // Sunday, Tuesday and today; Saturday is to come
  expect(over('received')).toBe(500);
  expect(over('started')).toBe(3);
  expect(over('longest')).toBe(3 * HOUR_MS);
  expect(over('daysWith')).toBe(2);
  expect(over('phone')).toBe((5 * HOUR_MS) / 3);
  expect(over('unlocks')).toBe(20);
  expect(over('picked')).toBe(8 * 60);
  expect(over('put')).toBe(21 * 60 + 30);
  expect(over('away')).toBe(14 * HOUR_MS);
  expect(over('habits')).toBeNull();
});

it('says each day by itself, and nothing of days unknown or to come', () => {
  expect(byDay('payments')).toEqual([0, 2, 0, 1, 1, 0, null]);
  expect(byDay('emptyDays')).toEqual([1, 0, 1, 0, 0, 1, null]);
  expect(byDay('daysWith')).toEqual([0, 1, 0, 1, 0, 0, null]);
  expect(byDay('phone')).toEqual([null, 2 * HOUR_MS, HOUR_MS, 2 * HOUR_MS, null, null, null]);
  expect(byDay('picked')).toEqual([null, 7 * 60, 8 * 60, 9 * 60, null, null, null]);
  expect(figureOver('phone', rows, ['2026-11-07'], TODAY, NOW)).toBeNull();
});

it('counts the habits kept on a day', () => {
  const habit = {
    id: 'h1',
    title: 'Walk',
    kind: 'yesNo',
    target: 0,
    targetKind: 'atLeast',
  } as FigureRows['habits'][number];
  const kept = {id: 'e', habitId: 'h1', day: '2026-11-02', state: 'done', value: 1, source: 'hand', note: ''} as const;
  const withHabit = {...rows, habits: [habit], habitEntries: [kept]};
  expect(figureDays('habits', withHabit, WEEK, TODAY, NOW).map(({value}) => value)).toEqual([0, 1, 0, 0, 0, 0, null]);
});

it('takes the average of each weekday known, and the days that stand out', () => {
  const phone = figureDays('phone', rows, WEEK, TODAY, NOW);
  expect(figureWeekdays('phone', phone).slice(0, 4)).toEqual([null, 2 * HOUR_MS, HOUR_MS, 2 * HOUR_MS]);
  expect(topDays('phone', phone).map(({day}) => day)).toEqual(['2026-11-04', '2026-11-02', '2026-11-03']);
  // A yes or no has no highest: its days are listed, newest first.
  const empty = figureDays('emptyDays', rows, WEEK, TODAY, NOW);
  expect(topDays('emptyDays', empty).map(({day}) => day)).toEqual(['2026-11-06', '2026-11-03', '2026-11-01']);
});

it('names the longest stretches and the apps, also within an hour', () => {
  expect(longestEntries(rows.entries, WEEK, NOW).map(({ms}) => ms)).toEqual([3 * HOUR_MS, HOUR_MS, 30 * MINUTE_MS]);
  expect(longestEntries(rows.entries, [], NOW)).toEqual([]);
  const atEight = figureRows(rows, {weekday: null, hour: 8});
  expect(figureApps(atEight, WEEK).map(({name, ms}) => [name, ms])).toEqual([['Maps', 30 * MINUTE_MS]]);
  expect(figureRows(rows, null)).toBe(rows);
});

it('every figure stands in one family and has a unit', () => {
  for (const figure of Object.values(FIGURES).flat()) {
    expect(besideFigure(figure)).toContain(figure);
    expect(unitOf(figure)).toBeTruthy();
  }
});
