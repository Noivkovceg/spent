import {parseDate, toDayKey} from './dates';
import type {DayRows} from './goTogether';
import {isKept} from './habits';
import {fromMoneyUnits, toMoneyUnits} from './money';
import {keptIn} from './monthByMonth';
import {phoneDays, phoneHabits} from './phoneHabits';
import {appTotals, screenPerDay, type AppUse} from './screenTime';
import {coveredPerDay, daySpan, MINUTE_MS, overlapMs, spanOf, type TimeEntryData} from './time';
import type {IsoDay} from './types';
import {screenWithin, type When} from './when';

/**
 * One figure of Stats by itself ("Usual payment", "Usually picked up"): what it was on each day, over a week
 * or a month, and on each weekday. Its pages compare the weeks or months with one another. Pure.
 */

/** The figures that have such a page, by the page of Stats they stand on. @internal */
export const FIGURES = {
  money: ['payments', 'usual', 'emptyDays', 'received'],
  time: ['started', 'longest', 'daysWith'],
  phone: ['phone', 'unlocks', 'picked', 'put', 'away'],
  habits: ['habits'],
} as const;
export type Figure = (typeof FIGURES)[keyof typeof FIGURES][number];

/** The figures that stand beside this one. */
export const besideFigure = (figure: Figure): readonly Figure[] =>
  Object.values<readonly Figure[]>(FIGURES).find(family => family.includes(figure)) ?? [figure];

/** What a figure is counted in: `clock` is minutes after midnight, `days` a yes or no for each day. */
export type FigureUnit = 'count' | 'money' | 'length' | 'clock' | 'days' | 'share';
const UNITS = {
  payments: 'count',
  usual: 'money',
  emptyDays: 'days',
  received: 'money',
  started: 'count',
  longest: 'length',
  daysWith: 'days',
  phone: 'length',
  unlocks: 'count',
  picked: 'clock',
  put: 'clock',
  away: 'length',
  habits: 'share',
} as const satisfies Record<Figure, FigureUnit>;
export const unitOf = (figure: Figure): FigureUnit => UNITS[figure];

export interface FigureRows extends DayRows {
  incomes: ReadonlyArray<{id: string; note: string; categoryId: string; amount: number; date: IsoDay}>;
}

/** The rows cut down to a part of the week: only the phone's figure is asked for one. */
export const figureRows = (rows: FigureRows, when: When | null): FigureRows =>
  when ? {...rows, screen: screenWithin(rows.screen, when)} : rows;

const middle = (values: readonly number[]): number | null =>
  [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) / 2)] ?? null;
const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);
const sumOfMoney = (rows: ReadonlyArray<{amount: number}>): number =>
  fromMoneyUnits(sum(rows.map(({amount}) => toMoneyUnits(amount))));

/** The figure over `days`, as Stats says it; null when nothing is known. Days still to come are left out. */
export const figureOver = (
  figure: Figure,
  rows: FigureRows,
  among: readonly IsoDay[],
  today: IsoDay,
  now: number,
): number | null => {
  const days = among.filter(day => day <= today);
  const [first] = days;
  const last = days[days.length - 1];
  if (!first || !last) {
    return null;
  }
  const inDays = new Set<string>(days);
  const payments = rows.payments.filter(({date}) => inDays.has(toDayKey(date)));
  const screen = rows.screen.filter(({day}) => inDays.has(day));
  const window = {start: daySpan(first).start, end: daySpan(last).end};
  const lengths = rows.entries.map(entry => overlapMs(spanOf(entry, now), window)).filter(ms => ms > 0);
  switch (figure) {
    case 'payments':
      return payments.length;
    case 'usual':
      return middle(payments.filter(({recurringId}) => !recurringId).map(({amount}) => amount));
    case 'emptyDays':
      return days.length - new Set(payments.map(({date}) => toDayKey(date))).size;
    case 'received':
      return sumOfMoney(rows.incomes.filter(({date}) => inDays.has(toDayKey(date))));
    case 'started':
      return lengths.length;
    case 'longest':
      return lengths.length === 0 ? null : Math.max(...lengths);
    case 'daysWith':
      return coveredPerDay(rows.entries, days, now).filter(ms => ms >= MINUTE_MS).length;
    case 'phone':
      return screenPerDay(screen, '', today);
    case 'unlocks': {
      const whole = screen.filter(({day}) => day < today);
      const counted = whole.length > 0 ? whole : screen;
      return counted.length === 0 ? null : Math.round(sum(counted.map(day => day.unlocks)) / counted.length);
    }
    case 'picked':
    case 'put':
    case 'away':
      return phoneHabits(screen, today)[figure];
    case 'habits':
      return keptIn(
        rows,
        days.filter(day => day < today),
      );
  }
};

export interface FigureDay {
  day: IsoDay;
  /** Null where it is not known, or still to come. */
  value: number | null;
}

/** The figure on each of `days`. Kept habits are counted, for a share of one day says little. */
export const figureDays = (
  figure: Figure,
  rows: FigureRows,
  days: readonly IsoDay[],
  today: IsoDay,
  now: number,
): FigureDay[] => {
  const alone = (): FigureDay[] =>
    days.map(day => ({day, value: day > today ? null : figureOver(figure, rows, [day], today, now)}));
  if (figure === 'picked' || figure === 'put' || figure === 'away') {
    const lived = new Map(phoneDays(rows.screen, today).map(one => [one.day, one[figure]]));
    return days.map(day => ({day, value: lived.get(day) ?? null}));
  }
  if (figure === 'habits') {
    const habits = new Map(rows.habits.map(habit => [habit.id, habit]));
    return days.map(day => ({
      day,
      value:
        day > today
          ? null
          : rows.habitEntries.filter(entry => {
              const habit = habits.get(entry.habitId);
              return entry.day === day && habit !== undefined && isKept(habit, entry);
            }).length,
    }));
  }
  if (figure === 'daysWith') {
    return coveredPerDay(rows.entries, days, now).map((ms, index) => {
      const day = days[index] ?? today;
      return {day, value: day > today ? null : ms >= MINUTE_MS ? 1 : 0};
    });
  }
  return alone();
};

/** An average day of each weekday, Sunday first, of the days known; null for a weekday with none. */
export const figureWeekdays = (figure: Figure, days: readonly FigureDay[]): Array<number | null> =>
  Array.from({length: 7}, (_, weekday) => {
    const own = days.flatMap(({day, value}) =>
      value !== null && parseDate(day).toDate().getDay() === weekday ? [value] : [],
    );
    return own.length === 0 ? null : unitOf(figure) === 'days' ? sum(own) : sum(own) / own.length;
  });

/** The days that stand out, the highest first; every day that counted, newest first, for a yes or no. */
export const topDays = (figure: Figure, days: readonly FigureDay[]): Array<{day: IsoDay; value: number}> => {
  const known = days.flatMap(({day, value}) => (value === null || value === 0 ? [] : [{day, value}]));
  return unitOf(figure) === 'days'
    ? known.reverse()
    : known.sort((a, b) => b.value - a.value || (a.day < b.day ? 1 : -1));
};

/** The longest single stretches of time over `days`, the longest first. */
export const longestEntries = (
  entries: readonly TimeEntryData[],
  days: readonly IsoDay[],
  now: number,
): Array<{entry: TimeEntryData; ms: number}> => {
  const [first] = days;
  const last = days[days.length - 1];
  return first && last
    ? entries
        .map(entry => ({
          entry,
          ms: overlapMs(spanOf(entry, now), {start: daySpan(first).start, end: daySpan(last).end}),
        }))
        .filter(({ms}) => ms > 0)
        .sort((a, b) => b.ms - a.ms)
    : [];
};

/** The apps in use over `days`, the longest first. */
export const figureApps = ({screen}: FigureRows, days: readonly IsoDay[]): AppUse[] => {
  const own = new Set(days);
  return appTotals(screen.filter(({day}) => own.has(day)));
};
