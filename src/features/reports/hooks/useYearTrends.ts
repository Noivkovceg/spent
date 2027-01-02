import {useCallback} from 'react';
import {getFirstRecordDay, getTrends} from '../../../data/services/trendsService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {periodKeyOf, yearOfKey} from '../../../domain/period';
import {isActiveMonth, trendYears, type TrendPoint} from '../../../domain/trends';
import {appendErrorLog} from '../../../platform/errorLog';
import {monthKeyNow} from '../../../pro/monthStart';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';

const TABLES: readonly WatchedTable[] = [
  'expenses',
  'refunds',
  'incomes',
  'time_entries',
  'habit_entries',
  'screen_days',
];

export interface YearFigures {
  /** Every year with a record of any kind, oldest first, up to this one. */
  all: readonly TrendPoint[];
  /** The same from the first year with money in it; none when there is no money at all. */
  shown: readonly TrendPoint[];
  /** This year: not over, so drawn paler and said "so far". */
  runningKey: string;
  failed: boolean;
}

/** Whole years beside each other. Read only while they are `on` the page; null until then. */
export const useYearTrends = (on: boolean): YearFigures | null => {
  const userId = useAppSelector(selectUserId);
  const monthStartDay = useMonthStartDay();
  // Read per render: the year it is now moves at midnight.
  const thisYear = yearOfKey(monthKeyNow());
  const load = useCallback(async (): Promise<YearFigures | null> => {
    if (!on || !userId) {
      return null;
    }
    const runningKey = String(thisYear);
    try {
      const first = await getFirstRecordDay(userId);
      const from = first === null ? thisYear : yearOfKey(periodKeyOf(first, monthStartDay));
      const all = await getTrends(userId, trendYears(from, thisYear, monthStartDay));
      const firstPaid = all.findIndex(isActiveMonth);
      return {all, shown: firstPaid < 0 ? [] : all.slice(firstPaid), runningKey, failed: false};
    } catch (error) {
      appendErrorLog(error, false);
      return {all: [], shown: [], runningKey, failed: true};
    }
  }, [on, userId, thisYear, monthStartDay]);
  return useFreshRead(load, TABLES);
};
