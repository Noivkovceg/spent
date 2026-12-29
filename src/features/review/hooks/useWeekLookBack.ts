import {useCallback, useMemo} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getWeekRows} from '../../../data/services/reviewService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {shiftIsoDay} from '../../../domain/dates';
import {reportPeriod, weekOf} from '../../../domain/timeReport';
import {isWeekFrom, isWeekNew, weekLookBack, type WeekLookBack} from '../../../domain/weekLookBack';
import {weekLookBackHiddenPreference} from '../../../platform/weekLookBack';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';

const TABLES: readonly WatchedTable[] = ['expenses', 'refunds', 'time_entries', 'habits', 'habit_entries'];

/**
 * Last week, for the first two days of a new one: `found` is null on other days, once it was put away,
 * and when nothing was recorded. The weeks are those of Stats' Time page, by the user's own first weekday.
 */
export const useWeekLookBack = () => {
  const userId = useAppSelector(selectUserId);
  const today = useToday();
  const weekOffset = weekStartOffset(usePreference(weekStartPreference));
  const monthStartDay = useMonthStartDay();
  const hidden = usePreference(weekLookBackHiddenPreference);
  const week = useMemo(
    () => reportPeriod('week', 1, today, {weekOffset, monthStartDay}),
    [today, weekOffset, monthStartDay],
  );
  const {start} = week.period;
  const due = isWeekNew(today, weekOffset) && !(hidden !== null && isWeekFrom(week.period, hidden));

  const load = useCallback(async (): Promise<WeekLookBack | null> => {
    if (!userId || !due) {
      return null;
    }
    const before = weekOf(shiftIsoDay(week.period.start, -1), weekOffset);
    const rows = await getWeekRows(userId, week.period, before);
    return weekLookBack(rows, {week, before, today, now: Date.now(), weekOffset, monthStartDay});
  }, [userId, due, week, today, weekOffset, monthStartDay]);

  const found = useFreshRead(load, TABLES);
  const hide = useCallback(() => weekLookBackHiddenPreference.set(start), [start]);
  return {found, start, hide};
};
