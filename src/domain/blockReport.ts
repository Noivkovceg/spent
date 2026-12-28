import {placeBlocks, type BlockData, type BlockRuleData} from './blocks';
import {momentOfDate} from './dayLayout';
import {sumAmounts} from './money';
import {daysOf, periodHas, type Period} from './period';
import {coveredMs, overlapMs, spanOf, type Span, type TimeEntryData} from './time';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';

/** An expense as the calendar needs it. */
export interface Payment {
  id: string;
  title: string;
  amount: number;
  /** As stored: a local date, most often with its time of day. */
  date: string;
}

/** One block on one day. */
interface BlockDay {
  day: IsoDay;
  ms: number;
  spent: number;
}

/** What one kind of block (Work, Commute, Sleep) came to over a period. */
export interface BlockTotal {
  key: string;
  title: string;
  color: string;
  categoryId: string | null;
  /** The block's own time. It is never added to the time of what was done in it. */
  ms: number;
  /** Of it, the time in which something with a name was going on. */
  namedMs: number;
  /** The days it was on, in order. */
  days: BlockDay[];
  spent: number;
  payments: number;
  /** What was paid for in it, the most frequent first. */
  titles: Array<{title: string; count: number; spent: number}>;
}

/** The part of `span` inside `window`; null when there is none. */
const partIn = (span: Span, window: Span): Span | null =>
  overlapMs(span, window) > 0 ? {start: Math.max(span.start, window.start), end: Math.min(span.end, window.end)} : null;

/** The titles of some payments, the most frequent first, each under the words it was last given. */
const countTitles = (payments: readonly Payment[]): BlockTotal['titles'] => {
  const byTitle = new Map<string, Payment[]>();
  for (const payment of [...payments].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    const key = titleKey(payment.title);
    byTitle.set(key, [...(byTitle.get(key) ?? []), payment]);
  }
  return [...byTitle.values()]
    .map(own => ({title: own[own.length - 1]?.title ?? '', count: own.length, spent: sumAmounts(own)}))
    .sort((a, b) => b.count - a.count || b.spent - a.spent);
};

/**
 * How long each kind of block was over the days of `period`, how much of it went to named things, and
 * what was paid in it. A block counts whole for the day it starts on, so a week holds seven nights and
 * not six and two halves; what has not happened yet is not counted. The rows must reach a day past the
 * period, for its last night. The longest first.
 */
export const blockReport = (
  rows: {
    rules: readonly BlockRuleData[];
    blocks: readonly BlockData[];
    entries: readonly TimeEntryData[];
    expenses: readonly Payment[];
  },
  period: Period,
  now: number,
): BlockTotal[] => {
  const soFar = {start: 0, end: now};
  const placed = placeBlocks(rows.rules, rows.blocks, [...daysOf(period), period.next]).flatMap(block => {
    const part = periodHas(period, block.day) ? partIn(block, soFar) : null;
    return part ? [{block, part}] : [];
  });
  const named = rows.entries.filter(entry => entry.title !== '').map(entry => spanOf(entry, now));
  const paid = rows.expenses.flatMap(payment => {
    const at = momentOfDate(payment.date);
    return at === null ? [] : [{payment, at}];
  });

  const byKind = new Map<string, typeof placed>();
  for (const one of placed) {
    const key = titleKey(one.block.title);
    byKind.set(key, [...(byKind.get(key) ?? []), one]);
  }
  return [...byKind]
    .map(([key, pieces]): BlockTotal => {
      const paidIn = (parts: typeof pieces): Payment[] =>
        paid.filter(({at}) => parts.some(({part}) => part.start <= at && at < part.end)).map(({payment}) => payment);
      const msOf = (parts: typeof pieces): number => parts.reduce((sum, {part}) => sum + part.end - part.start, 0);
      const all = paidIn(pieces);
      // Shown under the words and colour it was last given.
      const {title, color, categoryId} = pieces[pieces.length - 1]?.block ?? {title: '', color: '', categoryId: null};
      return {
        key,
        title,
        color,
        categoryId,
        ms: msOf(pieces),
        namedMs: pieces.reduce(
          (sum, {part}) => sum + coveredMs(named.map(span => partIn(span, part)).filter(span => span !== null)),
          0,
        ),
        days: [...new Set(pieces.map(({block}) => block.day))].map(day => {
          const own = pieces.filter(({block}) => block.day === day);
          return {day, ms: msOf(own), spent: sumAmounts(paidIn(own))};
        }),
        spent: sumAmounts(all),
        payments: all.length,
        titles: countTitles(all),
      };
    })
    .sort((a, b) => b.ms - a.ms);
};
