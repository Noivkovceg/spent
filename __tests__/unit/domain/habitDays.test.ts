/** How a habit's days read: kept, in between, short, skipped. Worked by hand from Loop's rules. */
import {
  habitDays,
  habitOnDay,
  isKeptMark,
  lookBack,
  markOn,
  type HabitRule,
  type HabitSaid,
} from '../../../src/domain/habitDays';
import {dayNumberOf} from '../../../src/domain/dayNumber';
import type {HabitState} from '../../../src/domain/habits';
import type {IsoDay} from '../../../src/domain/types';

const DAILY: HabitRule = {kind: 'yesNo', target: 1, targetKind: 'atLeast', times: 1, perDays: 1};
const THRICE_A_WEEK: HabitRule = {...DAILY, times: 3, perDays: 7};
const EVERY_THREE_DAYS: HabitRule = {...DAILY, times: 1, perDays: 3};
const PAGES: HabitRule = {...DAILY, kind: 'number', target: 20};
const COFFEE: HabitRule = {...PAGES, target: 2, targetKind: 'atMost'};
const TEN_A_WEEK: HabitRule = {...PAGES, target: 10, perDays: 7};

const day = (date: number): IsoDay => `2026-12-${String(date).padStart(2, '0')}` as IsoDay;
const said = (date: number, state: HabitState = 'done', value = 1): HabitSaid => ({day: day(date), state, value});
/** The marks from the first day known, a letter each. */
const read = (rule: HabitRule, entries: HabitSaid[], until: number): string => {
  const days = habitDays(rule, entries, day(until));
  const letters = {done: 'D', between: 'b', short: 's', skipped: 'k', missed: 'x', none: '.'};
  return (days?.marks ?? []).map(mark => letters[mark]).join('');
};

it('nothing said is no days at all, and what is said after the day asked about does not count', () => {
  expect(habitDays(DAILY, [], day(5))).toBeNull();
  expect(habitDays(DAILY, [said(6)], day(5))).toBeNull();
  expect(markOn(null, day(5))).toBe('none');
});

it('a daily habit reads as it was said', () => {
  expect(read(DAILY, [said(1), said(2), said(4, 'skipped'), said(5, 'missed')], 6)).toBe('DD.kx.');
  const days = habitDays(DAILY, [said(3)], day(5));
  expect(days?.first).toBe(dayNumberOf(day(3)));
  expect([day(2), day(3), day(4), day(9)].map(each => markOn(days, each))).toEqual(['none', 'done', 'none', 'none']);
});

describe('several times in so many days', () => {
  it('counts the days in between once the last of them is done', () => {
    // Three in one week: the seven days from the first are kept. Two are not enough.
    expect(read(THRICE_A_WEEK, [said(1), said(3)], 7)).toBe('D.D....');
    expect(read(THRICE_A_WEEK, [said(1), said(3), said(5)], 9)).toBe('DbDbDbb..');
  });

  it('moves an earlier round back rather than leave a gap', () => {
    // Every 3 days, done on the 1st and again a day early on the 3rd: the round of the 1st slides back.
    expect(read(EVERY_THREE_DAYS, [said(1), said(3)], 6)).toBe('bDbDbb.');
  });

  it('a day said as missed stays kept inside a full round, a skipped one shows as skipped', () => {
    expect(read(THRICE_A_WEEK, [said(1), said(2), said(3), said(4, 'missed'), said(5, 'skipped')], 7)).toBe('DDDbkbb');
  });

  it('once a month lasts as long as the month it began in', () => {
    const monthly: HabitRule = {...DAILY, times: 1, perDays: 30};
    const days = habitDays(monthly, [{day: '2026-02-03', state: 'done', value: 1}], '2026-03-10');
    expect(days?.marks.filter(isKeptMark)).toHaveLength(28);
    // Done on the last day of January: over February.
    const last = habitDays(monthly, [{day: '2026-01-31', state: 'done', value: 1}], '2026-03-10');
    expect(last?.marks.filter(isKeptMark)).toHaveLength(28);
  });
});

describe('a number', () => {
  it('is kept with enough of it, or not too much', () => {
    expect(read(PAGES, [said(1, 'done', 20), said(2, 'done', 19), said(4, 'skipped')], 4)).toBe('Ds.k');
    expect(read(COFFEE, [said(1, 'done', 2), said(2, 'done', 3), said(3, 'done', 0)], 4)).toBe('DsD.');
  });

  it('wanted over a week goes by the sum of the last seven days', () => {
    // 4 + 6 reach 10 on the 3rd; the 4 of the 1st no longer count on the 8th.
    expect(read(TEN_A_WEEK, [said(1, 'done', 4), said(3, 'done', 6)], 8)).toBe('s.Dbbbb.');
  });

  it('fractions that add up to the target reach it', () => {
    const third: HabitRule = {...PAGES, target: 0.3, perDays: 7};
    expect(read(third, [said(1, 'done', 0.1), said(2, 'done', 0.2)], 2)).toBe('sD');
  });
});

describe('on one day', () => {
  it('is due and left until it is done, skipped or said to be missed', () => {
    expect(habitOnDay(DAILY, [], day(5))).toEqual({mark: 'none', due: true, left: true});
    expect(habitOnDay(DAILY, [said(5)], day(5))).toEqual({mark: 'done', due: true, left: false});
    expect(habitOnDay(DAILY, [said(5, 'skipped')], day(5)).left).toBe(false);
    expect(habitOnDay(DAILY, [said(5, 'missed')], day(5)).left).toBe(false);
  });

  it('is not due while the days in between are kept, and shows when it was done all the same', () => {
    expect(habitOnDay(EVERY_THREE_DAYS, [said(4)], day(5))).toEqual({mark: 'between', due: false, left: false});
    expect(habitOnDay(EVERY_THREE_DAYS, [said(4), said(5)], day(5)).due).toBe(true);
  });

  it('a number that fell short is still to do; one over its limit is not', () => {
    expect(habitOnDay(PAGES, [said(5, 'done', 5)], day(5)).left).toBe(true);
    expect(habitOnDay(COFFEE, [said(5, 'done', 5)], day(5)).left).toBe(false);
  });
});

it('two rounds back are enough to read a day', () => {
  expect(lookBack(THRICE_A_WEEK)).toBe(15);
});
