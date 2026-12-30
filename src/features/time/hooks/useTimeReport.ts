import {useCallback, useMemo, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getTimeReportRows, type TimeReportRows} from '../../../data/services/timeReportService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {timeReport} from '../../../domain/timeReport';
import {todayIsoDay} from '../../../domain/dates';
import type {IsoDay} from '../../../domain/types';
import {appendErrorLog} from '../../../platform/errorLog';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';
import {useReportPeriod} from './useReportPeriod';

const TABLES: readonly WatchedTable[] = ['time_entries', 'expenses'];

/** The Time report's period and figures. `asked` opens the week of a day (useReportPeriod). */
export const useTimeReport = (asked?: {week: IsoDay}) => {
  const userId = useAppSelector(selectUserId);
  const {length, chooseLength, back, shift, period, weekOffset, monthStartDay} = useReportPeriod(asked);

  const [read, setRead] = useState<{of: typeof period; rows: TimeReportRows; now: number} | null>(null);
  const request = useRef(0);
  const load = useCallback(() => {
    if (!userId) {
      return;
    }
    const mine = ++request.current;
    getTimeReportRows(userId, period.before, period.window)
      .then(rows => {
        if (mine === request.current) {
          setRead({of: period, rows, now: Date.now()});
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId, period]);
  useFreshWhileFocused(load, TABLES);

  // Another period's figures are never shown under this one's name while it loads.
  const report = useMemo(
    () => (read && read.of === period ? timeReport(read.rows, period, todayIsoDay(), read.now) : null),
    [read, period],
  );

  const entries = read && read.of === period ? read.rows.entries : null;
  return {length, chooseLength, back, shift, period, report, entries, weekOffset, monthStartDay};
};
