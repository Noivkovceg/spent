import {parseDate, shiftIsoDay, toDayKey} from './dates';
import {fromMoneyUnits, toMoneyUnits} from './money';
import {daysOf, daysSoFarIn, periodFor, periodHas, shiftPeriodKey, type Period} from './period';
import {netSpent} from './periodMath';
import {groupTitles} from './titleGroups';
import type {IsoDay} from './types';
import {weekdayOf} from './weekdays';

/**
 * What a month's spending was made of, for the Money page of Stats: how it added up day by day, what was
 * paid for most, on which days and at what hours. It states what the records say and nothing more. Pure.
 */

/** A payment as these pages read it. */
export interface PaidRow {
  id: string;
  title: string;
  amount: number;
  categoryId: string;
  /** As stored: a local day, with its time when one is known. */
  date: string;
  /** Made by a rule (rent, a subscription): nobody chose its day or hour. */
  recurring: boolean;
  /** The stretch of time it was paid during, if one was running. */
  timeEntryId: string | null;
}

/** Money that came back, under the title and category of what it was paid for. */
interface BackRow {
  title: string;
  amount: number;
  categoryId: string;
  date: string;
}

export interface MoneyRows {
  payments: readonly PaidRow[];
  refunds: readonly BackRow[];
}

/** One thing paid for, whatever its titles: "Taxi to the market" and "Taxi to the office" are both Taxi. */
export interface PaidFor {
  key: string;
  name: string;
  /** Where its newest payment was put. */
  categoryId: string;
  count: number;
  /** Less what came back. */
  spent: number;
  countBefore: number;
  spentBefore: number;
}

/** A month and what it is set beside. */
export interface MoneyPeriods {
  period: Period;
  /** The same days of the month before: a month under way is never held against a whole one. */
  before: Period;
  /** All of the month before. */
  wholeBefore: Period;
}

export const moneyPeriods = (yearMonth: string, monthStartDay: number, today: IsoDay): MoneyPeriods => {
  const period = periodFor(yearMonth, monthStartDay);
  const wholeBefore = periodFor(shiftPeriodKey(yearMonth, -1), monthStartDay);
  const sameDays = shiftIsoDay(wholeBefore.start, daysSoFarIn(period, today));
  const isCut = periodHas(period, today) && sameDays < wholeBefore.next;
  return {period, before: isCut ? {start: wholeBefore.start, next: sameDays} : wholeBefore, wholeBefore};
};

export interface MoneyReport {
  spent: number;
  /** The same days of the month before; null when nothing was entered in them. */
  spentBefore: number | null;
  /** How many payments, and the middle one of those somebody chose: one large one does not move it. */
  count: number;
  usual: number | null;
  /** Days that have been, and how many of them had no payment. */
  days: number;
  emptyDays: number;
  /** What had been spent by the end of each day: here up to today, before to that month's end. */
  pace: {here: number[]; before: number[]};
  /** What each category had in the same days of the month before. */
  categoriesBefore: ReadonlyMap<string, number>;
  /** The most money first. */
  things: PaidFor[];
  /** An average day of each weekday, Sunday first, without what repeats by itself. */
  weekdays: number[];
  /** What was paid in each hour of the day; null when most payments do not say when. */
  hours: number[] | null;
  /** The largest first. */
  largest: PaidRow[];
  /** Whether bills were left out of the weekdays and hours. */
  hasBills: boolean;
}

/** The moment a payment was made, or null when only its day is known. */
export const momentOfPayment = (payment: {date: string; recurring: boolean}): number | null =>
  payment.recurring || !payment.date.includes('T') || payment.date.includes('T00:00:00')
    ? null
    : parseDate(payment.date).valueOf();

/** The rows of some days. */
export const paidWithin = ({payments, refunds}: MoneyRows, period: Period): MoneyRows => {
  const inside = (row: {date: string}): boolean => periodHas(period, toDayKey(row.date));
  return {payments: payments.filter(inside), refunds: refunds.filter(inside)};
};

/** What the rows come to, less what came back. */
export const spentOf = ({payments, refunds}: MoneyRows): number => netSpent(payments, refunds);

/** The middle payment of those somebody chose; null for none. */
const usualPayment = (payments: readonly PaidRow[]): number | null => {
  const amounts = payments
    .filter(payment => !payment.recurring)
    .map(payment => payment.amount)
    .sort((a, b) => a - b);
  return amounts[Math.floor((amounts.length - 1) / 2)] ?? null;
};

/** What had been spent by the end of each of `days`. */
const runningTotal = ({payments, refunds}: MoneyRows, days: readonly IsoDay[]): number[] => {
  const byDay = new Map<string, number>();
  const add = (date: string, units: number): void => {
    const day = toDayKey(date);
    byDay.set(day, (byDay.get(day) ?? 0) + units);
  };
  payments.forEach(({date, amount}) => add(date, toMoneyUnits(amount)));
  refunds.forEach(({date, amount}) => add(date, -toMoneyUnits(amount)));
  let units = 0;
  return days.map(day => {
    units += byDay.get(day) ?? 0;
    return fromMoneyUnits(units);
  });
};

const sumsBy = <T extends {amount: number}>(rows: readonly T[], keyOf: (row: T) => string): Map<string, number> => {
  const units = new Map<string, number>();
  for (const row of rows) {
    const key = keyOf(row);
    units.set(key, (units.get(key) ?? 0) + toMoneyUnits(row.amount));
  }
  return units;
};

/** What each key came to, less what came back on it. */
const netBy = (rows: MoneyRows, keyOf: (row: {title: string; categoryId: string}) => string): Map<string, number> => {
  const back = sumsBy(rows.refunds, keyOf);
  const paid = sumsBy(rows.payments, keyOf);
  return new Map(
    [...new Set([...paid.keys(), ...back.keys()])].map(key => [
      key,
      fromMoneyUnits((paid.get(key) ?? 0) - (back.get(key) ?? 0)),
    ]),
  );
};

/** What was paid for in `here`, the most money first, and the same things in `before`. */
export const paidFor = (here: MoneyRows, before: MoneyRows): PaidFor[] => {
  // Both at once, so that a thing is the same thing in each.
  const groupOf = groupTitles([...here.payments, ...before.payments]);
  const keyOf = (row: {title: string}): string => groupOf(row.title).key;
  const spent = netBy(here, keyOf);
  const spentBefore = netBy(before, keyOf);
  const timesIn = (payments: readonly PaidRow[], key: string): PaidRow[] => payments.filter(row => keyOf(row) === key);
  return [...new Set(here.payments.map(keyOf))]
    .flatMap(key => {
      const own = timesIn(here.payments, key);
      const newest = own.reduce<PaidRow | undefined>(
        (last, one) => (last && last.date > one.date ? last : one),
        undefined,
      );
      return newest
        ? [
            {
              key,
              name: groupOf(newest.title).name,
              categoryId: newest.categoryId,
              count: own.length,
              spent: spent.get(key) ?? 0,
              countBefore: timesIn(before.payments, key).length,
              spentBefore: spentBefore.get(key) ?? 0,
            },
          ]
        : [];
    })
    .sort((a, b) => b.spent - a.spent || (a.key < b.key ? -1 : 1));
};

/** Fewer payments than this with a time on them say nothing about the hours. */
const LEAST_TIMED = 5;

/** What was paid in each hour of the day; null when most of the payments do not say when they were made. */
export const paidByHour = (payments: readonly PaidRow[]): number[] | null => {
  const chosen = payments.filter(payment => !payment.recurring);
  const units = Array.from({length: 24}, () => 0);
  let timed = 0;
  for (const payment of chosen) {
    const moment = momentOfPayment(payment);
    if (moment !== null) {
      const hour = new Date(moment).getHours();
      units[hour] = (units[hour] ?? 0) + toMoneyUnits(payment.amount);
      timed++;
    }
  }
  return timed >= LEAST_TIMED && timed * 2 >= chosen.length ? units.map(fromMoneyUnits) : null;
};

/** What the payments of each weekday come to, Sunday first. */
export const paidByWeekday = (payments: readonly PaidRow[]): number[] => {
  const byDay = sumsBy(payments, ({date}) => String(weekdayOf(toDayKey(date) as IsoDay))); // toDayKey's shape is YYYY-MM-DD
  return Array.from({length: 7}, (_, weekday) => fromMoneyUnits(byDay.get(String(weekday)) ?? 0));
};

/** How many of the largest payments are named. */
const LARGEST = 5;

export const moneyReport = (
  rows: MoneyRows,
  {period, before, wholeBefore}: MoneyPeriods,
  today: IsoDay,
): MoneyReport => {
  const here = paidWithin(rows, period);
  const there = paidWithin(rows, before);
  const days = daysOf(period).slice(0, daysSoFarIn(period, today));
  const paidOn = new Set(here.payments.map(({date}) => toDayKey(date)));
  const chosen = here.payments.filter(payment => !payment.recurring);
  const byWeekday = paidByWeekday(chosen);
  const datesOf = (weekday: number): number => days.filter(day => weekdayOf(day) === weekday).length;
  return {
    spent: spentOf(here),
    spentBefore: there.payments.length === 0 ? null : spentOf(there),
    count: here.payments.length,
    usual: usualPayment(here.payments),
    days: days.length,
    emptyDays: days.filter(day => !paidOn.has(day)).length,
    pace: {here: runningTotal(here, days), before: runningTotal(paidWithin(rows, wholeBefore), daysOf(wholeBefore))},
    categoriesBefore: netBy(there, ({categoryId}) => categoryId),
    things: paidFor(here, there),
    weekdays: byWeekday.map((spent, weekday) => spent / Math.max(1, datesOf(weekday))),
    hours: paidByHour(here.payments),
    largest: [...here.payments].sort((a, b) => b.amount - a.amount || (a.date < b.date ? 1 : -1)).slice(0, LARGEST),
    hasBills: chosen.length < here.payments.length,
  };
};
