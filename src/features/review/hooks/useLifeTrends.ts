import {useCallback, useMemo} from 'react';
import {getGoalRows} from '../../../data/services/reviewService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {goTogether, type Together} from '../../../domain/goTogether';
import {monthByMonth, type MonthFigures} from '../../../domain/monthByMonth';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import type {LifeTrendsPart} from '../../../ui/lifeTrends';

const TABLES: readonly WatchedTable[] = [
  'expenses',
  'refunds',
  'time_entries',
  'habits',
  'habit_entries',
  'screen_days',
];

/** The figures of the months shown and the days in them that go together. Null until they are read. */
export const useLifeTrends = (
  months: LifeTrendsPart['months'],
): {figures: MonthFigures[]; together: Together[]} | null => {
  const userId = useAppSelector(selectUserId);
  const today = useToday();
  // By what is in them: the page makes the list anew each time it is drawn.
  const said = months.map(({period}) => `${period.start} ${period.next}`).join(',');
  const periods = useMemo(() => months.map(({period}) => period), [said]); // eslint-disable-line react-hooks/exhaustive-deps
  const load = useCallback(async () => {
    const [first] = periods;
    const last = periods[periods.length - 1];
    if (!userId || !first || !last) {
      return null;
    }
    const all = {start: first.start, next: last.next};
    const rows = await getGoalRows(userId, all);
    const now = Date.now();
    return {figures: monthByMonth(rows, periods, today, now), together: goTogether(rows, all, today, now)};
  }, [userId, periods, today]);
  return useFreshRead(load, TABLES);
};
