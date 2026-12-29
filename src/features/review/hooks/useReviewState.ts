import {useCallback} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getMonthReview} from '../../../data/services/goalService';
import {getFinishedMonths} from '../../../data/services/reviewService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import type {MonthReviewData} from '../../../domain/goals';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';

const TABLES: readonly WatchedTable[] = ['month_reviews'];

interface ReviewState {
  /** The user's words, and whether it is finished; null when nothing was written yet. */
  review: MonthReviewData | null;
  /** Every finished month, this one too, the latest first. */
  finished: string[];
}

/** What the user wrote about `month`, and the reviews finished so far. Null until it is read. */
export const useReviewState = (month: string): ReviewState | null => {
  const userId = useAppSelector(selectUserId);
  const load = useCallback(async (): Promise<ReviewState | null> => {
    if (!userId) {
      return null;
    }
    const [review, finished] = await Promise.all([getMonthReview(userId, month), getFinishedMonths(userId)]);
    return {review, finished};
  }, [userId, month]);
  return useFreshRead(load, TABLES);
};
