/** The figures behind a habit's charts. */
import {shiftIsoDay} from '../../../src/domain/dates';
import {habitDays, type HabitDays, type HabitRule, type HabitSaid} from '../../../src/domain/habitDays';
import {habitHistory, habitWeekdays, strengthLine} from '../../../src/domain/habitHistory';
import type {IsoDay} from '../../../src/domain/types';

const DAILY: HabitRule = {kind: 'yesNo', target: 1, targetKind: 'atLeast', times: 1, perDays: 1};
const STARTS = {weekOffset: 1, monthStartDay: 1};
/** Monday, 28 December 2026. */
const TODAY: IsoDay = '2026-12-28';

const daysOf = (entries: HabitSaid[], rule = DAILY): HabitDays => {
  const days = habitDays(rule, entries, TODAY);
  if (!days) {
    throw new Error('nothing said');
  }
  return days;
};
const doneFrom = (first: IsoDay, count: number, value = 1): HabitSaid[] =>
  Array.from({length: count}, (_, i) => ({day: shiftIsoDay(first, i), state: 'done', value}));

describe('history', () => {
  it('months: how many times, against the month before over as many days', () => {
    // All of November, and the first ten days of December.
    const bars = habitHistory(daysOf(doneFrom('2026-11-01', 40)), false, 'month', TODAY, STARTS);
    expect(bars).toHaveLength(4);
    expect(bars[3]).toEqual({period: {start: '2026-12-01', next: '2027-01-01'}, figure: 10, before: 28});
    expect(bars[2]).toEqual({period: {start: '2026-11-01', next: '2026-12-01'}, figure: 30, before: null});
  });

  it('weeks begin on the day the user chose', () => {
    const days = daysOf(doneFrom('2026-12-20', 9));
    const monday = habitHistory(days, false, 'week', TODAY, STARTS);
    expect(monday.map(bar => bar.figure)).toEqual([0, 1, 7, 1]);
    expect(monday[3]?.before).toBe(1);
    const sunday = habitHistory(days, false, 'week', TODAY, {...STARTS, weekOffset: 0});
    expect(sunday.map(bar => bar.figure)).toEqual([0, 0, 7, 2]);
  });

  it('quarters and years add months up; a number is summed', () => {
    const run: HabitRule = {...DAILY, kind: 'number', target: 5};
    const days = daysOf([...doneFrom('2025-12-30', 4, 5), ...doneFrom('2026-10-01', 2, 3)], run);
    const quarters = habitHistory(days, true, 'quarter', TODAY, STARTS);
    expect(quarters.map(bar => [bar.period.start, bar.figure])).toEqual([
      ['2025-10-01', 10],
      ['2026-01-01', 10],
      ['2026-04-01', 0],
      ['2026-07-01', 0],
      ['2026-10-01', 6],
    ]);
    expect(habitHistory(days, true, 'year', TODAY, STARTS).map(bar => bar.figure)).toEqual([0, 0, 10, 16]);
  });

  it('a long one shows its last months only, by the month start the user chose', () => {
    const bars = habitHistory(daysOf(doneFrom('2020-01-01', 2500)), false, 'month', TODAY, {
      ...STARTS,
      monthStartDay: 10,
    });
    expect(bars).toHaveLength(12);
    expect(bars[11]?.period).toEqual({start: '2026-12-10', next: '2027-01-10'});
  });
});

describe('weekdays', () => {
  it('give the share of each weekday it was done on, skipped ones left out', () => {
    // Two Mondays done, one skipped, one open; Tuesdays never.
    const shares = habitWeekdays(
      daysOf([
        ...doneFrom('2026-12-07', 1),
        ...doneFrom('2026-12-14', 1),
        {day: '2026-12-21', state: 'skipped', value: 0},
      ]),
      false,
    );
    expect(shares[1]).toEqual({weekday: 1, counted: 3, done: 2, figure: 2 / 3});
    expect(shares[2]).toEqual({weekday: 2, counted: 3, done: 0, figure: 0});
  });

  it('give a number its average, and nothing for a weekday that has not come yet', () => {
    const run: HabitRule = {...DAILY, kind: 'number', target: 5};
    const shares = habitWeekdays(daysOf([{day: '2026-12-27', state: 'done', value: 8}], run), true);
    expect(shares[0]?.figure).toBe(8);
    expect(shares[1]?.figure).toBe(0);
    expect(shares[4]).toEqual({weekday: 4, counted: 0, done: 0, figure: 0});
  });
});

describe('the strength line', () => {
  const days = daysOf(doneFrom('2026-12-19', 10));
  const scores = Array.from({length: 10}, (_, i) => (i + 1) / 10);

  it('ends today and is 0 before the habit began', () => {
    const line = strengthLine(days, scores, 30, 60);
    expect(line).toHaveLength(30);
    expect(line[0]).toEqual({day: '2026-11-29', score: 0});
    expect(line[29]).toEqual({day: TODAY, score: 1});
  });

  it('thins out a long stretch, first and last day kept', () => {
    const line = strengthLine(days, scores, 365, 12);
    expect(line).toHaveLength(12);
    expect(line[0]?.day).toBe('2025-12-29');
    expect(line[11]?.day).toBe(TODAY);
  });

  it('shows all of it when asked, a week at least', () => {
    expect(strengthLine(days, scores, null, 60)).toHaveLength(10);
    const young = daysOf(doneFrom(TODAY, 1));
    expect(strengthLine(young, [0.05], null, 60)).toHaveLength(7);
  });
});
