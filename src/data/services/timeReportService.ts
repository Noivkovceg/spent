import type {Span, TimeEntryData} from '../../domain/time';
import {getEntriesIn, getExpensesOfEntries, type PaidDuring} from './timeService';

/** Everything a time report is worked out from. */
export interface TimeReportRows {
  /** Entries with some of their time in the period or the one before it. */
  entries: readonly TimeEntryData[];
  /** What was paid during those entries. */
  paid: readonly PaidDuring[];
}

/** Reads the entries of `window`, and of `before`, the stretch it is compared with, in one go. */
export const getTimeReportRows = async (userId: string, before: Span, window: Span): Promise<TimeReportRows> => {
  const entries = await getEntriesIn(userId, {start: before.start, end: window.end});
  return {entries, paid: await getExpensesOfEntries(entries.map(entry => entry.id))};
};
