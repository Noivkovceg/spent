import {useCallback, useState} from 'react';
import {getFigureRows} from '../../../data/services/reviewService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {getFirstRecordDay} from '../../../data/services/trendsService';
import {monthKeysOf, periodKeyOf, yearBeforeSoFar, yearOfKey, yearPeriod} from '../../../domain/period';
import {yearReview, type YearReview} from '../../../domain/yearReview';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';

const TABLES: readonly WatchedTable[] = [
  'expenses',
  'refunds',
  'incomes',
  'time_entries',
  'habits',
  'habit_entries',
  'screen_days',
];

/** The year looked back on: the one asked for, or this one. Its figures, null until they are read. */
export const useYearReview = (asked: number | undefined) => {
  const userId = useAppSelector(selectUserId);
  const today = useToday();
  const monthStartDay = useMonthStartDay();
  const thisYear = yearOfKey(periodKeyOf(today, monthStartDay));
  const [year, setYear] = useState(Math.min(asked ?? thisYear, thisYear));
  const running = year === thisYear;
  const load = useCallback(async (): Promise<{review: YearReview; firstYear: number} | null> => {
    if (!userId) {
      return null;
    }
    const whole = yearPeriod(year, monthStartDay);
    const before = running ? yearBeforeSoFar(year, today, monthStartDay) : yearPeriod(year - 1, monthStartDay);
    const [rows, first] = await Promise.all([
      getFigureRows(userId, {start: before.start, next: whole.next}),
      getFirstRecordDay(userId),
    ]);
    const years = {keys: monthKeysOf(year), monthStartDay, year: whole, before, today, now: Date.now()};
    return {
      review: yearReview(rows, years),
      firstYear: first === null ? year : yearOfKey(periodKeyOf(first, monthStartDay)),
    };
  }, [userId, year, running, today, monthStartDay]);
  const read = useFreshRead(load, TABLES);
  return {
    year,
    running,
    review: read?.review ?? null,
    canGoForward: year < thisYear,
    /** Nothing was written down before the first year. */
    shift: (by: -1 | 1) => setYear(now => Math.min(thisYear, Math.max(now + by, read?.firstYear ?? now))),
  };
};
