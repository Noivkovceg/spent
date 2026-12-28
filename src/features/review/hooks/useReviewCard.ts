import {useCallback} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getMonthReview, setMonthGoalDone} from '../../../data/services/goalService';
import {getMonthCounts} from '../../../data/services/reviewService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {daysLeftIn, isWorthReviewing} from '../../../domain/monthFindings';
import type {GoalNow} from '../../../domain/goalProgress';
import {dayNumberIn, periodFor, periodKeyOf, shiftPeriodKey, type Period} from '../../../domain/period';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';
import {useFreshRead} from './useFreshRead';
import {useMonthGoals} from './useMonthGoals';
import {REVIEW_FROM_DAYS_LEFT} from './useReviewMonth';

const TABLES: readonly WatchedTable[] = ['month_reviews', 'expenses', 'time_entries', 'habit_entries'];
/** For this many days after a month its review is asked for. */
const INVITE_DAYS = 7;

interface Invitation {
  month: string;
  period: Period;
  /** The month its goals are for. */
  next: Period;
  /** Something was written already. */
  started: boolean;
}

/** What the card on Today shows: the review that is due, the goals of the month it is, and how long it still runs. */
export const useReviewCard = () => {
  const userId = useAppSelector(selectUserId);
  const today = useToday();
  const monthStartDay = useMonthStartDay();
  const month = periodKeyOf(today, monthStartDay);
  const period = periodFor(month, monthStartDay);
  const daysLeft = daysLeftIn(period, today);
  const previous = shiftPeriodKey(month, -1);
  const due = daysLeft <= REVIEW_FROM_DAYS_LEFT ? month : dayNumberIn(period, today) <= INVITE_DAYS ? previous : null;

  const load = useCallback(async (): Promise<Invitation | null> => {
    if (!userId || due === null) {
      return null;
    }
    const dueDays = periodFor(due, monthStartDay);
    const review = await getMonthReview(userId, due);
    if ((review?.finishedAt ?? null) !== null || !isWorthReviewing(await getMonthCounts(userId, dueDays))) {
      return null;
    }
    return {
      month: due,
      period: dueDays,
      next: periodFor(shiftPeriodKey(due, 1), monthStartDay),
      started: review !== null,
    };
  }, [userId, due, monthStartDay]);

  const invitation = useFreshRead(load, TABLES);
  const goals: GoalNow[] = useMonthGoals(month) ?? [];
  const reportFailure = useReportFailure('review.saveFailed');
  const tick = async ({goal}: GoalNow) => {
    try {
      await setMonthGoalDone(goal.id, goal.doneAt === null);
    } catch (error) {
      await reportFailure(error);
    }
  };
  return {invitation, goals, period, daysLeft, previous, tick};
};
