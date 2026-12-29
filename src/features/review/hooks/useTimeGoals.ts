import {useCallback} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getTimeGoals} from '../../../data/services/goalService';
import {getEntriesIn} from '../../../data/services/timeService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {goalWeeks, weeksOver, windowOf, type GoalWeek} from '../../../domain/goalProgress';
import type {TimeGoalData} from '../../../domain/goals';
import type {Period} from '../../../domain/period';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';

const TABLES: readonly WatchedTable[] = ['time_goals', 'time_entries'];

export interface TimeGoalWeeks {
  goal: TimeGoalData;
  /** The weeks of the period, in order; none before it began. */
  weeks: GoalWeek[];
}

/** The weekly time goals, each over the weeks that `period` touches. Null until they are read. */
export const useTimeGoals = (period: Period): TimeGoalWeeks[] | null => {
  const userId = useAppSelector(selectUserId);
  const weekOffset = weekStartOffset(usePreference(weekStartPreference));
  const {start, next} = period;
  const load = useCallback(async (): Promise<TimeGoalWeeks[] | null> => {
    if (!userId) {
      return null;
    }
    const goals = await getTimeGoals(userId);
    const weeks = weeksOver({start, next}, weekOffset);
    const [first] = weeks;
    const last = weeks[weeks.length - 1];
    if (goals.length === 0 || !first || !last) {
      return [];
    }
    const entries = await getEntriesIn(userId, windowOf({start: first.start, next: last.next}));
    const now = Date.now();
    return goals.map(goal => ({goal, weeks: goalWeeks(goal, entries, weeks, now)}));
  }, [userId, start, next, weekOffset]);
  return useFreshRead(load, TABLES);
};
