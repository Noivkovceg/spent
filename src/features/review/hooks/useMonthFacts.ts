import {useCallback} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getReviewRows} from '../../../data/services/reviewService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {monthFindings, monthTotals, type Finding, type MonthTotals} from '../../../domain/monthFindings';
import {periodFor, shiftPeriodKey} from '../../../domain/period';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {useMonthPeriod, useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';

const TABLES: readonly WatchedTable[] = [
  'expenses',
  'refunds',
  'time_entries',
  'tasks',
  'block_rules',
  'blocks',
  'habits',
  'habit_entries',
  'time_goals',
  'screen_days',
];

interface MonthFacts {
  findings: Finding[];
  totals: MonthTotals;
}

/** What stood out in `month`, and its figures. Null until its records are read. */
export const useMonthFacts = (month: string): MonthFacts | null => {
  const userId = useAppSelector(selectUserId);
  const monthStartDay = useMonthStartDay();
  const period = useMonthPeriod(month);
  const weekOffset = weekStartOffset(usePreference(weekStartPreference));
  const load = useCallback(async (): Promise<MonthFacts | null> => {
    if (!userId) {
      return null;
    }
    const before = periodFor(shiftPeriodKey(month, -1), monthStartDay);
    const rows = await getReviewRows(userId, period, before);
    const months = {month: period, before, now: Date.now(), weekOffset};
    return {findings: monthFindings(rows, months), totals: monthTotals(rows, months)};
  }, [userId, month, monthStartDay, period, weekOffset]);
  return useFreshRead(load, TABLES);
};
