import {useCallback} from 'react';
import {getScreenDays, syncScreenTime} from '../../../data/services/screenTimeService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {shiftIsoDay} from '../../../domain/dates';
import type {ScreenDay} from '../../../domain/screenTime';
import type {IsoDay} from '../../../domain/types';
import {logRejection} from '../../../platform/errorLog';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';

const TABLES: readonly WatchedTable[] = ['screen_days'];

/** One day's screen time, brought up to now; null for a day nothing is known about. */
export const useScreenDay = (day: IsoDay): ScreenDay | null => {
  const userId = useAppSelector(selectUserId);
  const load = useCallback(async () => {
    if (!userId) {
      return null;
    }
    // Not waited for: what is known shows at once, and the watch reads again when more is saved.
    logRejection(syncScreenTime(userId));
    return (await getScreenDays(userId, {start: day, next: shiftIsoDay(day, 1)}))[0] ?? null;
  }, [userId, day]);
  return useFreshRead(load, TABLES);
};
