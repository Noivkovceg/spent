import {useCallback} from 'react';
import {getFirstRecordDay, getTrends} from '../../../data/services/trendsService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {shiftIsoDay, todayIsoDay} from '../../../domain/dates';
import {lastDayOf, periodKeyOf, yearBeforeSoFar, yearOfKey} from '../../../domain/period';
import type {IsoDay} from '../../../domain/types';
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

/** Records that began this many days into last year, or later, leave too much of it out to pass over. */
const LATE_START_DAYS = 31;

/** Last year up to this day of it. */
interface SameDayBefore {
  point: TrendPoint;
  day: IsoDay;
  /** The first day with money, when that was well after last year began: less of it was written down. */
  since: string | null;
}

export interface YearFigures {
  /** Every year with a record of any kind, oldest first, up to this one. */
  all: readonly TrendPoint[];
  /** The same from the first year with money in it; none when there is no money at all. */
  shown: readonly TrendPoint[];
  /** This year: not over, so drawn paler and said "so far". */
  runningKey: string;
  /** Null when last year had no money in it by this day. */
  before: SameDayBefore | null;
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
      const soFar = yearBeforeSoFar(thisYear, todayIsoDay(), monthStartDay);
      const [all, [point], firstMoney] = await Promise.all([
        getTrends(userId, trendYears(from, thisYear, monthStartDay)),
        getTrends(userId, [{key: String(thisYear - 1), period: soFar}]),
        getFirstRecordDay(userId, 'money'),
      ]);
      const before: SameDayBefore | null =
        point && isActiveMonth(point)
          ? {
              point,
              day: lastDayOf(soFar),
              since: firstMoney !== null && firstMoney >= shiftIsoDay(soFar.start, LATE_START_DAYS) ? firstMoney : null,
            }
          : null;
      const firstPaid = all.findIndex(isActiveMonth);
      return {all, shown: firstPaid < 0 ? [] : all.slice(firstPaid), runningKey, before, failed: false};
    } catch (error) {
      appendErrorLog(error, false);
      return {all: [], shown: [], runningKey, before: null, failed: true};
    }
  }, [on, userId, thisYear, monthStartDay]);
  return useFreshRead(load, TABLES);
};
