import {useCallback, useMemo} from 'react';
import {getGoalRows} from '../../../data/services/reviewService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {togetherDays, twoSides, type Together} from '../../../domain/goTogether';
import {periodFor, periodKeyOf, type Period} from '../../../domain/period';
import {weekdayOf} from '../../../domain/weekdays';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';

const TABLES: readonly WatchedTable[] = [
  'expenses',
  'refunds',
  'time_entries',
  'habits',
  'habit_entries',
  'screen_days',
];

/** The days behind one line of "Days that go together": all of them, by month and by weekday. */
export const useTogether = ({mark, measure, period}: Pick<Together, 'mark' | 'measure'> & {period: Period}) => {
  const userId = useAppSelector(selectUserId);
  const today = useToday();
  const monthStartDay = useMonthStartDay();
  const {start, next} = period;
  const {of, title} = mark;
  const load = useCallback(async () => {
    if (!userId) {
      return null;
    }
    const rows = await getGoalRows(userId, {start, next});
    return {
      days: togetherDays(rows, {start, next}, today, Date.now(), {mark: {of, title}, measure}),
      habitId: of === 'habit' ? (rows.habits.find(habit => habit.title === title)?.id ?? null) : null,
    };
  }, [userId, start, next, today, of, title, measure]);
  const read = useFreshRead(load, TABLES);
  return useMemo(() => {
    if (!read) {
      return null;
    }
    const {days} = read;
    const keys = [...new Set(days.map(({day}) => periodKeyOf(day, monthStartDay)))];
    return {
      ...read,
      ...twoSides(days),
      months: keys.map(key => ({
        key,
        period: periodFor(key, monthStartDay),
        ...twoSides(days.filter(({day}) => periodKeyOf(day, monthStartDay) === key)),
      })),
      /** Sunday first. */
      weekdays: Array.from({length: 7}, (_, weekday) => twoSides(days.filter(({day}) => weekdayOf(day) === weekday))),
    };
  }, [read, monthStartDay]);
};
