import {useCallback, useMemo, useState} from 'react';
import {getMoneyRows, getTimedTitles} from '../../../data/services/moneyReportService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {
  detailMonths,
  detailReach,
  moneyDetail,
  perMonth,
  rowsOfSubject,
  type MoneySubject,
} from '../../../domain/moneyDetail';
import {readWhen} from '../../../domain/when';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {useNotDeleted} from '../../../ui/hooks/useNotDeleted';

const TABLES: readonly WatchedTable[] = ['expenses', 'refunds', 'categories', 'time_entries'];

/** All the money, or a part of it (domain/moneyDetail), over the last months, and one of those looked at closely. */
export const useMoneyDetail = ({of, key}: MoneySubject, yearMonth: string, whenOf?: string) => {
  const userId = useAppSelector(selectUserId);
  const today = useToday();
  const monthStartDay = useMonthStartDay();
  const months = useMemo(() => detailMonths(yearMonth, monthStartDay, today), [yearMonth, monthStartDay, today]);
  /** The month looked at; the last one until another bar is tapped. */
  const [pickedMonth, pick] = useState(yearMonth);
  const load = useCallback(async () => {
    if (!userId) {
      return null;
    }
    const reach = detailReach(yearMonth, monthStartDay);
    const [rows, titles] = await Promise.all([getMoneyRows(userId, reach), getTimedTitles(userId, reach)]);
    return {rows, titles};
  }, [userId, yearMonth, monthStartDay]);
  const read = useFreshRead(load, TABLES);
  const payments = useNotDeleted(read?.rows.payments ?? []);
  const shown = useMemo(() => {
    const month = months.find(one => one.yearMonth === pickedMonth) ?? months[months.length - 1];
    if (!read || !month) {
      return null;
    }
    const subject: MoneySubject = {of, key};
    const rows = rowsOfSubject({...read.rows, payments}, subject, read.titles, readWhen(whenOf));
    return {month, bars: perMonth(rows, months), detail: moneyDetail(rows, subject, month, read.titles)};
  }, [read, payments, months, pickedMonth, of, key, whenOf]);
  return {shown, pick};
};
