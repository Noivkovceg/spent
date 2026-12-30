import {useCallback} from 'react';
import {getScreenDays, syncScreenTime} from '../../../data/services/screenTimeService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {getEntriesIn} from '../../../data/services/timeService';
import {appDetail, type AppDetail} from '../../../domain/appDetail';
import {daysOf} from '../../../domain/period';
import {logRejection} from '../../../platform/errorLog';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';
import {useReportPeriod} from './useReportPeriod';

const TABLES: readonly WatchedTable[] = ['screen_days', 'time_entries'];

/** One app over a week or a month. Null until it is read. */
export const useAppDetail = (app: string, name: string) => {
  const userId = useAppSelector(selectUserId);
  const when = useReportPeriod();
  const {period, before, today} = when;
  const load = useCallback(async (): Promise<AppDetail | null> => {
    if (!userId) {
      return null;
    }
    // Not waited for: what is known shows at once, and the watch reads again when more is saved.
    logRejection(syncScreenTime(userId));
    const [days, daysBefore, entries] = await Promise.all([
      getScreenDays(userId, period.period),
      getScreenDays(userId, before),
      getEntriesIn(userId, period.window),
    ]);
    return appDetail(
      {app, name},
      {days, before: daysBefore, entries},
      period.period,
      daysOf(period.period),
      today,
      Date.now(),
    );
  }, [userId, app, name, period, before, today]);
  return {...when, detail: useFreshRead(load, TABLES)};
};
