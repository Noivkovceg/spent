import {shiftIsoDay, toDayKey} from './dates';
import type {FigureRows} from './figures';
import {askedDays, windowOf} from './goalProgress';
import {habitDays} from './habitDays';
import {bestStreaks, habitStreaks, type Streak} from './habitStreaks';
import {keptShare} from './habits';
import {fromMoneyUnits, toMoneyUnits} from './money';
import {daysOf, periodFor, periodHas, type Period} from './period';
import {netSpent} from './periodMath';
import {appTotals, screenPerDay} from './screenTime';
import {coveredPerDay, totalsBy} from './time';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';

/**
 * A whole year looked back on (Spent): money, time, habits and the phone, worked out from the records of it
 * and of the year before. As the monthly review, it says what happened and advises nothing. Pure.
 */

/** The rows of both years: payments with their own ids, for the largest opens, and refunds with their days. */
export interface YearRows extends FigureRows {
  payments: ReadonlyArray<FigureRows['payments'][number] & {id: string}>;
  refunds: ReadonlyArray<FigureRows['refunds'][number] & {date: string}>;
}

export interface ReviewYears {
  /** The year's twelve months, by the month start day. */
  keys: readonly string[];
  monthStartDay: number;
  year: Period;
  /** The year before; for a year still running, only as far as this one has come. */
  before: Period;
  today: IsoDay;
  now: number;
}

/** A month of the year with a figure. */
interface MonthFigure {
  key: string;
  figure: number;
}

interface YearMoney {
  spent: number;
  received: number;
  /** Null when last year was not written down from near its start: there is nothing fair to compare with. */
  spentBefore: number | null;
  /** The months with the most and the least spent; null with fewer than three whole ones. */
  most: MonthFigure | null;
  least: MonthFigure | null;
  /** Where it went, the largest first. */
  categories: Array<{id: string; spent: number}>;
  /** The categories that changed most, the largest change first; none without a year to compare with. */
  changed: Array<{id: string; spent: number; before: number}>;
  largest: {id: string; title: string; amount: number; date: string} | null;
  /** What was paid for most often. */
  often: {title: string; count: number; spent: number} | null;
}

interface YearTime {
  ms: number;
  msBefore: number | null;
  most: MonthFigure | null;
  activities: Array<{title: string; categoryId: string | null; ms: number}>;
}

export interface YearHabit {
  id: string;
  title: string;
  icon: string | null;
  color: string;
  /** How much of what it asked for was kept, 0 to 100, from the day it began. */
  percent: number;
  before: number | null;
  /** The longest run of days in the year. */
  run: Streak | null;
  /** The day it was given up, if that was in this year. */
  givenUp: IsoDay | null;
}

interface YearPhone {
  perDayMs: number;
  beforePerDayMs: number | null;
  app: {app: string; name: string; ms: number} | null;
}

export interface YearReview {
  money: YearMoney | null;
  time: YearTime | null;
  /** The best kept first. */
  habits: YearHabit[];
  phone: YearPhone | null;
}

/** A year is comparable when its records begin within this many days of its start. */
const BEGAN_BY_DAY = 31;
const MOST_CATEGORIES = 5;
const MOST_CHANGED = 3;
const MOST_ACTIVITIES = 5;
/** Fewer whole months than this, and none of them is "the most". */
const LEAST_MONTHS = 3;
/** A thing paid for fewer times than this is not said to be frequent. */
const LEAST_TIMES = 5;
/** A habit asked for less long than this says nothing about a year. */
const LEAST_HABIT_DAYS = 14;
/** Fewer days of screen time than this are not a year's average. */
const LEAST_SCREEN_DAYS = 14;
/** A category changed by less than this part of it is the same. */
const LEAST_CHANGE = 0.1;

const sumOf = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0);

/** Whether the earliest of `days` is near enough to the start of `period`. */
const beganIn = (days: readonly string[], period: Period): boolean => {
  const by = shiftIsoDay(period.start, BEGAN_BY_DAY);
  return days.some(day => day >= period.start && day < by);
};

/** The months that are over, each with its figure. */
const wholeMonths = (years: ReviewYears, figureOf: (month: Period) => number): MonthFigure[] =>
  years.keys.flatMap(key => {
    const month = periodFor(key, years.monthStartDay);
    const figure = figureOf(month);
    // A month with nothing in it was not written down, or is still to come.
    return month.next <= years.today && figure > 0 ? [{key, figure}] : [];
  });

const extremes = (months: readonly MonthFigure[]): {most: MonthFigure | null; least: MonthFigure | null} => {
  const ranked = [...months].sort((a, b) => b.figure - a.figure);
  const enough = ranked.length >= LEAST_MONTHS;
  return {most: (enough && ranked[0]) || null, least: (enough && ranked.at(-1)) || null};
};

const within = <T extends {date: string; amount: number}>(rows: readonly T[], period: Period): T[] =>
  rows.filter(({date}) => periodHas(period, date));

const spentBy = (payments: FigureRows['payments'], refunds: FigureRows['refunds']): Map<string, number> => {
  const units = new Map<string, number>();
  const add =
    (sign: 1 | -1) =>
    (row: {categoryId: string | null; amount: number}): void => {
      const id = row.categoryId ?? '';
      units.set(id, (units.get(id) ?? 0) + sign * toMoneyUnits(row.amount));
    };
  payments.forEach(add(1));
  refunds.forEach(add(-1));
  return new Map([...units].map(([id, amount]) => [id, fromMoneyUnits(amount)]));
};

const moneyOf = (rows: YearRows, years: ReviewYears): YearMoney | null => {
  const payments = within(rows.payments, years.year);
  const refunds = within(rows.refunds, years.year);
  const incomes = within(rows.incomes, years.year);
  if (payments.length === 0 && incomes.length === 0) {
    return null;
  }
  const paidBefore = within(rows.payments, years.before);
  const refundsBefore = within(rows.refunds, years.before);
  const comparable = beganIn(
    paidBefore.map(({date}) => toDayKey(date)),
    years.before,
  );
  const here = spentBy(payments, refunds);
  const there = spentBy(paidBefore, refundsBefore);
  const change = (one: {spent: number; before: number}): number => Math.abs(one.spent - one.before);

  const titles = new Map<string, {title: string; count: number; units: number}>();
  for (const payment of payments) {
    const key = titleKey(payment.title);
    const known = titles.get(key) ?? {title: payment.title, count: 0, units: 0};
    known.count++;
    known.units += toMoneyUnits(payment.amount);
    titles.set(key, known);
  }
  titles.delete('');
  const [often] = [...titles.values()].sort((a, b) => b.count - a.count || b.units - a.units);
  const [largest] = [...payments].sort((a, b) => b.amount - a.amount);

  return {
    spent: netSpent(payments, refunds),
    received: netSpent(incomes, []),
    spentBefore: comparable ? netSpent(paidBefore, refundsBefore) : null,
    ...extremes(wholeMonths(years, month => netSpent(within(payments, month), within(refunds, month)))),
    categories: [...here]
      .map(([id, spent]) => ({id, spent}))
      .filter(({spent}) => spent > 0)
      .sort((a, b) => b.spent - a.spent)
      .slice(0, MOST_CATEGORIES),
    changed: comparable
      ? [...new Set([...here.keys(), ...there.keys()])]
          .map(id => ({id, spent: here.get(id) ?? 0, before: there.get(id) ?? 0}))
          .filter(one => change(one) > LEAST_CHANGE * Math.max(one.spent, one.before))
          .sort((a, b) => change(b) - change(a))
          .slice(0, MOST_CHANGED)
      : [],
    largest: largest
      ? {
          id: largest.id,
          title: largest.title,
          amount: largest.amount,
          date: largest.date,
        }
      : null,
    often:
      often && often.count >= LEAST_TIMES
        ? {title: often.title, count: often.count, spent: fromMoneyUnits(often.units)}
        : null,
  };
};

const timeOf = ({entries}: YearRows, years: ReviewYears): YearTime | null => {
  /** What was covered on each day of a period that has come; two things at once count once. */
  const perDay = (period: Period): number[] =>
    coveredPerDay(
      entries,
      daysOf(period).filter(day => day <= years.today),
      years.now,
    );
  const ms = sumOf(perDay(years.year));
  if (ms === 0) {
    return null;
  }
  const comparable = beganIn(
    entries.map(({startAt}) => toDayKey(new Date(startAt))),
    years.before,
  );
  const named = entries.filter(({title}) => titleKey(title) !== '');
  const newest = new Map(named.map(entry => [titleKey(entry.title), entry]));
  return {
    ms,
    msBefore: comparable ? sumOf(perDay(years.before)) : null,
    most: extremes(wholeMonths(years, month => sumOf(perDay(month)))).most,
    activities: totalsBy(named, ({title}) => titleKey(title), windowOf(years.year), years.now)
      .slice(0, MOST_ACTIVITIES)
      .map(total => ({
        title: newest.get(total.key)?.title ?? '',
        categoryId: newest.get(total.key)?.categoryId ?? null,
        ms: total.ms,
      })),
  };
};

const habitsOf = (rows: YearRows, years: ReviewYears): YearHabit[] => {
  // Today can still be kept, so it is held against nobody.
  const lastDay = shiftIsoDay(years.today < years.year.next ? years.today : years.year.next, -1);
  return rows.habits
    .flatMap(habit => {
      const entries = rows.habitEntries.filter(entry => entry.habitId === habit.id);
      const ended = habit.archivedAt === null ? null : (toDayKey(new Date(habit.archivedAt)) as IsoDay); // YYYY-MM-DD
      const share = (period: Period): number | null => {
        const asked = askedDays(entries, period, lastDay).filter(day => ended === null || day < ended);
        return asked.length < LEAST_HABIT_DAYS ? null : keptShare(habit, entries, asked);
      };
      const here = share(years.year);
      if (here === null) {
        return [];
      }
      const there = share(years.before);
      const days = habitDays(
        habit,
        entries.filter(({day}) => periodHas(years.year, day)),
        ended !== null && ended <= lastDay ? shiftIsoDay(ended, -1) : lastDay,
      );
      return [
        {
          id: habit.id,
          title: habit.title,
          icon: habit.icon,
          color: habit.color,
          percent: Math.round(100 * here),
          before: there === null ? null : Math.round(100 * there),
          run: (days && bestStreaks(habitStreaks(days), 1)[0]) ?? null,
          givenUp: ended !== null && periodHas(years.year, ended) ? ended : null,
        },
      ];
    })
    .sort((a, b) => b.percent - a.percent || (b.run?.length ?? 0) - (a.run?.length ?? 0));
};

const phoneOf = ({screen}: YearRows, years: ReviewYears): YearPhone | null => {
  const inPeriod = (period: Period) => screen.filter(({day}) => periodHas(period, day) && day < years.today);
  const [here, there] = [inPeriod(years.year), inPeriod(years.before)];
  const perDayMs = here.length < LEAST_SCREEN_DAYS ? null : screenPerDay(here, '', years.today);
  if (perDayMs === null) {
    return null;
  }
  const [app] = appTotals(here);
  return {
    perDayMs,
    beforePerDayMs: there.length < LEAST_SCREEN_DAYS ? null : screenPerDay(there, '', years.today),
    app: app ? {app: app.app, name: app.name, ms: app.ms} : null,
  };
};

export const yearReview = (rows: YearRows, years: ReviewYears): YearReview => ({
  money: moneyOf(rows, years),
  time: timeOf(rows, years),
  habits: habitsOf(rows, years),
  phone: phoneOf(rows, years),
});
