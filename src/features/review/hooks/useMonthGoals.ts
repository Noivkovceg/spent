import {useCallback} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getMonthGoals} from '../../../data/services/goalService';
import {getGoalRows} from '../../../data/services/reviewService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {goalsNow, type GoalNow} from '../../../domain/goalProgress';
import {useMonthPeriod} from '../../../ui/hooks/useMonthStartDay';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';

const TABLES: readonly WatchedTable[] = [
  'month_goals',
  'expenses',
  'refunds',
  'time_entries',
  'habits',
  'habit_entries',
  'screen_days',
];

/** A month's goals, each with how far it is. Null until they are read. */
export const useMonthGoals = (month: string): GoalNow[] | null => {
  const userId = useAppSelector(selectUserId);
  const period = useMonthPeriod(month);
  const load = useCallback(async (): Promise<GoalNow[] | null> => {
    if (!userId) {
      return null;
    }
    const goals = await getMonthGoals(userId, month);
    // Most months of most people have none: then there is nothing else to read.
    return goals.length === 0 ? [] : goalsNow(goals, await getGoalRows(userId, period), period, Date.now());
  }, [userId, month, period]);
  return useFreshRead(load, TABLES);
};
