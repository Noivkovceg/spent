import {diffDates, isLocalIsoDate, shiftIsoDay, toDayKey} from './dates';
import {toMoneyUnits} from './money';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';
import {weekdayOf} from './weekdays';

/**
 * What a person pays for again and again ("Taxi to the market", 25 most times), offered on an empty Add
 * spent form as one tap. Read from what they entered; nothing is saved by it. Pure.
 */

/** A payment as this needs it. */
export interface PaidBefore {
  title: string;
  /** In the user's own currency, whatever was handed over. */
  amount: number;
  categoryId: string;
  accountId: string | null;
  /** As stored: a local day, with its time when one is known. */
  date: string;
  /** Made by a rule (rent, a subscription): it comes by itself. */
  recurring: boolean;
}

/** One thing to offer. The category and the account are those of its latest payment, active or not. */
export type UsualPayment = Pick<PaidBefore, 'title' | 'amount' | 'categoryId' | 'accountId'>;

/** How far back it looks. */
const WINDOW_DAYS = 60;
/** Paid less often than this, it is no habit yet. */
const LEAST_TIMES = 3;
/** More would be a list to read, not a tap. */
const MOST_OFFERED = 6;
/** A payment this old says half as much about today. */
const HALF_LIFE_DAYS = 21;

/** Hours between two times of day, the short way round the clock: 23:30 and 00:30 are one apart. */
const hoursApart = (a: number, b: number): number => {
  const minutes = Math.abs(a - b);
  return Math.min(minutes, 24 * 60 - minutes) / 60;
};

/**
 * How much a payment says that the same is being paid now: newer says more, and so does one made at
 * about this time of day (the taxi to the office, the taxi home) or on this weekday.
 */
const likeness = (date: string, now: Date): number => {
  const day = toDayKey(date) as IsoDay; // toDayKey's shape is YYYY-MM-DD
  const today = toDayKey(now) as IsoDay;
  // Midnight to the second is a day written down without its time.
  const timed = isLocalIsoDate(date) && date.includes('T') && !date.includes('T00:00:00');
  const apart = timed
    ? hoursApart(Number(date.slice(11, 13)) * 60 + Number(date.slice(14, 16)), now.getHours() * 60 + now.getMinutes())
    : Infinity;
  const sameTime = apart <= 1.5 ? 2 : apart <= 3 ? 1 : 0;
  const sameWeekday = weekdayOf(day) === weekdayOf(today) ? 1 : 0;
  const age = Math.max(0, diffDates(today, day));
  return 0.5 ** (age / HALF_LIFE_DAYS) * (1 + sameTime + sameWeekday);
};

/** The amount paid most often; of two paid equally often, the one paid last. `payments` come newest first. */
const usualAmount = (payments: readonly PaidBefore[]): number => {
  const times = new Map<number, number>();
  for (const {amount} of payments) {
    const units = toMoneyUnits(amount);
    times.set(units, (times.get(units) ?? 0) + 1);
  }
  const most = Math.max(...times.values());
  return payments.find(({amount}) => times.get(toMoneyUnits(amount)) === most)?.amount ?? 0;
};

/** What to offer at `now`, the likeliest first. */
export const usualPayments = (payments: readonly PaidBefore[], now: Date): UsualPayment[] => {
  const since = shiftIsoDay(toDayKey(now), -WINDOW_DAYS);
  const byTitle = new Map<string, PaidBefore[]>();
  for (const payment of payments) {
    const key = titleKey(payment.title);
    if (key !== '' && payment.amount > 0 && !payment.recurring && toDayKey(payment.date) >= since) {
      byTitle.set(key, [...(byTitle.get(key) ?? []), payment]);
    }
  }
  return [...byTitle]
    .filter(([, own]) => own.length >= LEAST_TIMES)
    .map(([key, own]) => ({
      key,
      own: [...own].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
      weight: own.reduce((sum, {date}) => sum + likeness(date, now), 0),
    }))
    .sort((a, b) => b.weight - a.weight || (a.key < b.key ? -1 : 1))
    .slice(0, MOST_OFFERED)
    .flatMap(({own}) => {
      const [latest] = own;
      return latest
        ? [
            {
              title: latest.title.trim(),
              amount: usualAmount(own),
              categoryId: latest.categoryId,
              accountId: latest.accountId,
            },
          ]
        : [];
    });
};
