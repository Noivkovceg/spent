import {useCallback, useMemo, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getTimeReportRows, type TimeReportRows} from '../../../data/services/timeReportService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {reportPeriod, timeReport, type ReportLength} from '../../../domain/timeReport';
import {todayIsoDay} from '../../../domain/dates';
import {appendErrorLog} from '../../../platform/errorLog';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useFreshWhileFocused, useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';

const TABLES: readonly WatchedTable[] = ['time_entries', 'expenses'];

/** The Time report's period and figures. `back` counts periods before the current one. */
export const useTimeReport = () => {
  const userId = useAppSelector(selectUserId);
  const today = useToday();
  const weekStart = usePreference(weekStartPreference);
  const monthStartDay = useMonthStartDay();
  const [length, setLength] = useState<ReportLength>('week');
  const [back, setBack] = useState(0);
  const period = useMemo(
    () => reportPeriod(length, back, today, {weekOffset: weekStartOffset(weekStart), monthStartDay}),
    [length, back, today, weekStart, monthStartDay],
  );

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
  const chooseLength = useCallback((next: ReportLength) => {
    setLength(next);
    setBack(0);
  }, []);
  const shift = useCallback((delta: -1 | 1) => setBack(current => Math.max(0, current - delta)), []);

  return {length, chooseLength, back, shift, period, report};
};
