import {useCallback, useMemo} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getWeekRows} from '../../../data/services/reviewService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {shiftIsoDay} from '../../../domain/dates';
import {monthFindings, type Finding} from '../../../domain/monthFindings';
import {daysSoFarIn, monthIndexOfKey, periodFor, periodKeyOf, shiftPeriodKey, yearOfKey} from '../../../domain/period';
import {weekOf, weeksBack} from '../../../domain/timeReport';
import type {InShortPart} from '../../../ui/inShort';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {usePreference} from '../../../ui/hooks/usePreference';

const TABLES: readonly WatchedTable[] = ['expenses', 'refunds', 'time_entries', 'tasks', 'blocks', 'screen_days'];
/** So many are read at a glance. */
const MOST = 3;

/**
 * What stands out in one part of life over the time a page of Stats shows, the most useful first, and the
 * days it is about. A week or month still going on is set beside as many days of the one before.
 */
export const useInShort = ({area, period, yearMonth}: InShortPart) => {
  const userId = useAppSelector(selectUserId);
  const today = useToday();
  const monthStartDay = useMonthStartDay();
  const weekOffset = weekStartOffset(usePreference(weekStartPreference));
  const {start, next} = period;
  const when = useMemo(() => {
    const whole = {start, next};
    const days = daysSoFarIn(whole, today);
    const before =
      yearMonth === undefined
        ? weekOf(shiftIsoDay(start, -1), weekOffset)
        : periodFor(shiftPeriodKey(yearMonth, -1), monthStartDay);
    const going = next > today;
    const sameDays = shiftIsoDay(before.start, days);
    const current = periodKeyOf(today, monthStartDay);
    return {
      days,
      month: going ? {start, next: shiftIsoDay(start, days)} : whole,
      before: going && sameDays < before.next ? {start: before.start, next: sameDays} : before,
      length: yearMonth === undefined ? ('week' as const) : ('month' as const),
      back:
        yearMonth === undefined
          ? weeksBack(start, today, weekOffset)
          : (yearOfKey(current) - yearOfKey(yearMonth)) * 12 + monthIndexOfKey(current) - monthIndexOfKey(yearMonth),
    };
  }, [start, next, yearMonth, today, monthStartDay, weekOffset]);
  const load = useCallback(async (): Promise<Finding[] | null> => {
    // A time that has not begun has nothing to say.
    if (!userId || when.days <= 0) {
      return null;
    }
    const {month, before} = when;
    const rows = await getWeekRows(userId, month, before);
    return monthFindings(rows, {month, before, now: Date.now(), weekOffset}, area).slice(0, MOST);
  }, [userId, when, weekOffset, area]);
  return {findings: useFreshRead(load, TABLES) ?? [], ...when};
};
