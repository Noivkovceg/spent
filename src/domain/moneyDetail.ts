import {toDayKey} from './dates';
import {daysIn, periodFor, shiftPeriodKey, type Period} from './period';
import {
  moneyPeriods,
  paidByHour,
  paidByWeekday,
  paidFor,
  paidWithin,
  spentOf,
  type MoneyPeriods,
  type MoneyRows,
  type PaidFor,
  type PaidRow,
} from './moneyReport';
import {distinctTitles, titleCovers} from './titleGroups';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';

/** One thing paid for ("Taxi"), or one category, over the last months. Pure. */

export interface MoneySubject {
  of: 'thing' | 'category';
  /** The thing's name, which covers every title that begins with it, as a goal about it does; or a category's id. */
  key: string;
}

/** How many months stand side by side. */
const MONTHS = 6;

/** The months a detail page compares, oldest first, the last being `yearMonth`. */
export const detailMonths = (
  yearMonth: string,
  monthStartDay: number,
  today: IsoDay,
): Array<MoneyPeriods & {yearMonth: string}> =>
  Array.from({length: MONTHS}, (_, index) => {
    const key = shiftPeriodKey(yearMonth, index + 1 - MONTHS);
    return {yearMonth: key, ...moneyPeriods(key, monthStartDay, today)};
  });

/** Everything those months are worked out from: they and the month before the first. */
export const detailReach = (yearMonth: string, monthStartDay: number): Period => ({
  start: periodFor(shiftPeriodKey(yearMonth, -MONTHS), monthStartDay).start,
  next: periodFor(yearMonth, monthStartDay).next,
});

/** The payments a page is about, and what came back on them. */
export const rowsOfSubject = (rows: MoneyRows, {of, key}: MoneySubject): MoneyRows => {
  // The same few titles come again and again: each is looked at once.
  const known = new Map<string, boolean>();
  const isOwn = (row: {title: string; categoryId: string}): boolean => {
    if (of === 'category') {
      return row.categoryId === key;
    }
    const covers = known.get(row.title) ?? titleCovers(key, row.title);
    known.set(row.title, covers);
    return covers;
  };
  return {payments: rows.payments.filter(isOwn), refunds: rows.refunds.filter(isOwn)};
};

/** What the subject came to in each month, for the bars. */
export const perMonth = (
  rows: MoneyRows,
  months: ReturnType<typeof detailMonths>,
): Array<{yearMonth: string; period: Period; spent: number}> =>
  months.map(({yearMonth, period}) => ({yearMonth, period, spent: spentOf(paidWithin(rows, period))}));

export interface MoneyDetail {
  spent: number;
  count: number;
  /** In the same days of the month before. */
  spentBefore: number;
  countBefore: number;
  /** What one came to on average; null for none, and when all of it came back. */
  each: number | null;
  /** Its titles, or a category's things, the most money first; empty when it is only one. */
  parts: PaidFor[];
  /** Sunday first. */
  weekdays: number[];
  hours: number[] | null;
  /** What was being timed when it was paid, the most frequent first. */
  during: Array<{title: string; count: number}>;
  /** Newest first. */
  payments: PaidRow[];
  /** What one fewer a week would keep in a month; null for what is not bought often, or repeats by itself. */
  oneLess: number | null;
}

/** So often in a month a thing is a habit, and one less a week is a real choice. */
const OFTEN = 4;
/** How many of the things going on meanwhile are named. */
const MOST_DURING = 3;

/** What was going on when these were paid. A timed taxi ride is the taxi, so it is left out. */
const goingOn = (
  payments: readonly PaidRow[],
  titles: ReadonlyMap<string, string>,
): Array<{title: string; count: number}> => {
  const found = new Map<string, {title: string; count: number}>();
  for (const {timeEntryId, title} of payments) {
    const during = timeEntryId === null ? '' : (titles.get(timeEntryId) ?? '').trim();
    if (during !== '' && !titleCovers(during, title) && !titleCovers(title, during)) {
      const key = titleKey(during);
      found.set(key, {title: during, count: (found.get(key)?.count ?? 0) + 1});
    }
  }
  return [...found.values()].sort((a, b) => b.count - a.count || (a.title < b.title ? -1 : 1)).slice(0, MOST_DURING);
};

/** The titles a thing goes by, each on its own: "Taxi to the market" beside "Taxi to the office". */
const partsOfThing = (here: MoneyRows, there: MoneyRows): PaidFor[] =>
  distinctTitles(here.payments)
    .flatMap(title => {
      const key = titleKey(title);
      const own = ({payments, refunds}: MoneyRows): MoneyRows => ({
        payments: payments.filter(row => titleKey(row.title) === key),
        refunds: refunds.filter(row => titleKey(row.title) === key),
      });
      const [now, before] = [own(here), own(there)];
      const [first] = now.payments;
      return first
        ? [
            {
              key,
              name: title,
              categoryId: first.categoryId,
              count: now.payments.length,
              spent: spentOf(now),
              countBefore: before.payments.length,
              spentBefore: spentOf(before),
            },
          ]
        : [];
    })
    .sort((a, b) => b.spent - a.spent || (a.key < b.key ? -1 : 1));

/** Everything about the subject in one month; `rows` are already its own, `titles` those of the time entries. */
export const moneyDetail = (
  rows: MoneyRows,
  {of}: MoneySubject,
  {period, before}: MoneyPeriods,
  titles: ReadonlyMap<string, string>,
): MoneyDetail => {
  const here = paidWithin(rows, period);
  const there = paidWithin(rows, before);
  const spent = spentOf(here);
  const count = here.payments.length;
  const each = count > 0 && spent > 0 ? spent / count : null;
  const parts = of === 'category' ? paidFor(here, there) : partsOfThing(here, there);
  const isChosen = here.payments.every(payment => !payment.recurring);
  return {
    spent,
    count,
    spentBefore: spentOf(there),
    countBefore: there.payments.length,
    each,
    parts: parts.length > 1 ? parts : [],
    weekdays: paidByWeekday(here.payments),
    hours: paidByHour(here.payments),
    during: goingOn(here.payments, titles),
    payments: [...here.payments].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    oneLess: of === 'thing' && isChosen && count >= OFTEN && each !== null ? (each * daysIn(period)) / 7 : null,
  };
};

/** The day a payment was made on. */
export const dayOfPayment = (payment: {date: string}): IsoDay => toDayKey(payment.date) as IsoDay; // toDayKey's shape is YYYY-MM-DD
