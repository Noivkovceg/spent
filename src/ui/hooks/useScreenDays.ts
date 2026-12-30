import {useCallback, useMemo} from 'react';
import {getScreenDays, syncScreenTime} from '../../data/services/screenTimeService';
import type {WatchedTable} from '../../data/services/tableChanges';
import type {Period} from '../../domain/period';
import type {ScreenDay} from '../../domain/screenTime';
import type {IsoDay} from '../../domain/types';
import {logRejection} from '../../platform/errorLog';
import {useAppSelector} from '../../store/hooks';
import {selectUserId} from '../../store/slices/userIdSlice';
import {useFreshRead} from './useFreshRead';

const TABLES: readonly WatchedTable[] = ['screen_days'];
const NONE: ReadonlyMap<IsoDay, ScreenDay> = new Map();

/** The days of a period the phone's use is known for, brought up to now; none while `on` is false. */
export const useScreenDays = ({start, next}: Period, on: boolean): ReadonlyMap<IsoDay, ScreenDay> => {
  const userId = useAppSelector(selectUserId);
  const load = useCallback(async () => {
    if (!userId || !on) {
      return null;
    }
    // Not waited for: what is known shows at once, and the watch reads again when more is saved.
    logRejection(syncScreenTime(userId));
    return getScreenDays(userId, {start, next});
  }, [userId, on, start, next]);
  const days = useFreshRead(load, TABLES);
  return useMemo(() => (days ? new Map(days.map(day => [day.day, day])) : NONE), [days]);
};
