import {useCallback, useEffect} from 'react';
import {getScreenDays, hasScreenDays, syncScreenTime} from '../../../data/services/screenTimeService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {getEntriesIn} from '../../../data/services/timeService';
import {appsDuring, type AppsDuring} from '../../../domain/appUse';
import {daysOf} from '../../../domain/period';
import {phoneHabits, type PhoneHabits} from '../../../domain/phoneHabits';
import {screenReport, type ScreenDay, type ScreenReport} from '../../../domain/screenTime';
import {logRejection} from '../../../platform/errorLog';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';
import {useReportPeriod} from './useReportPeriod';
import {useScreenAccess} from '../../../ui/hooks/useScreenAccess';

const TABLES: readonly WatchedTable[] = ['screen_days', 'time_entries'];

interface ScreenRead {
  report: ScreenReport;
  days: ScreenDay[];
  /** Whether the phone's use was ever kept. */
  ever: boolean;
  habits: PhoneHabits;
  /** The apps in use during what was timed. */
  during: AppsDuring[];
}

/** The Phone page of Stats: its period, whether the phone may be read, and what is known. */
export const useScreenReport = () => {
  const userId = useAppSelector(selectUserId);
  const when = useReportPeriod();
  const {allowed, ask} = useScreenAccess();
  const {period, before, today} = when;
  const load = useCallback(async (): Promise<ScreenRead | null> => {
    if (!userId) {
      return null;
    }
    // Not waited for: what is known shows at once, and the watch reads again when more is saved.
    logRejection(syncScreenTime(userId));
    const [days, daysBefore, entries, ever] = await Promise.all([
      getScreenDays(userId, period.period),
      getScreenDays(userId, before),
      getEntriesIn(userId, period.window),
      hasScreenDays(userId),
    ]);
    const report = screenReport({days, before: daysBefore}, daysOf(period.period), today);
    return {report, days, ever, habits: phoneHabits(days, today), during: appsDuring(days, entries, Date.now())};
  }, [userId, period, before, today]);
  const read = useFreshRead(load, TABLES);
  useEffect(() => {
    // Just allowed: the page is already open, so nothing else would ask.
    if (allowed && userId) {
      logRejection(syncScreenTime(userId));
    }
  }, [allowed, userId]);
  return {...when, allowed, ask, read};
};
