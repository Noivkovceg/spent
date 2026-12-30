import {useCallback, useMemo} from 'react';
import {getMoneyRows} from '../../../data/services/moneyReportService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {moneyPeriods, moneyReport, type MoneyPeriods, type MoneyReport} from '../../../domain/moneyReport';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {useNotDeleted} from '../../../ui/hooks/useNotDeleted';

const TABLES: readonly WatchedTable[] = ['expenses', 'refunds', 'categories'];

/** What the month was made of, and the days it is set beside. The report is null until its rows are read. */
export const useMoneyReport = (yearMonth: string): {periods: MoneyPeriods; report: MoneyReport | null} => {
  const userId = useAppSelector(selectUserId);
  const today = useToday();
  const monthStartDay = useMonthStartDay();
  const periods = useMemo(() => moneyPeriods(yearMonth, monthStartDay, today), [yearMonth, monthStartDay, today]);
  const load = useCallback(
    async () => (userId ? getMoneyRows(userId, {start: periods.wholeBefore.start, next: periods.period.next}) : null),
    [userId, periods],
  );
  const rows = useFreshRead(load, TABLES);
  const payments = useNotDeleted(rows?.payments ?? []);
  const report = useMemo(
    () => (rows ? moneyReport({...rows, payments}, periods, today) : null),
    [rows, payments, periods, today],
  );
  return {periods, report};
};
