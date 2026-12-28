import {useState} from 'react';
import {daysLeftIn} from '../../../domain/monthFindings';
import {monthIndexOfKey, periodFor, periodKeyOf, shiftPeriodKey, yearOfKey} from '../../../domain/period';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthPeriod, useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';

/** A month can be looked back on from its last two days on. */
export const REVIEW_FROM_DAYS_LEFT = 2;

/** The latest month there is a review of: this one in its last days, else the last that is over. */
export const useLatestReview = (): string => {
  const today = useToday();
  const monthStartDay = useMonthStartDay();
  const current = periodKeyOf(today, monthStartDay);
  return daysLeftIn(periodFor(current, monthStartDay), today) <= REVIEW_FROM_DAYS_LEFT
    ? current
    : shiftPeriodKey(current, -1);
};

/** Which month the review is of: the one asked for, or the last that is over. Its neighbours, and how far one can step. */
export const useReviewMonth = (asked: string | undefined) => {
  const today = useToday();
  const monthStartDay = useMonthStartDay();
  const current = periodKeyOf(today, monthStartDay);
  const [month, setMonth] = useState(asked ?? shiftPeriodKey(current, -1));
  const nextMonth = shiftPeriodKey(month, 1);
  const period = useMonthPeriod(month);
  const next = useMonthPeriod(nextMonth);
  const latest = useLatestReview();
  return {
    month,
    period,
    nextMonth,
    next,
    /** The month before the one looked back on. */
    before: useMonthPeriod(shiftPeriodKey(month, -1)),
    canGoForward: month < latest,
    /** A goal for a month that is over would change nothing. */
    canPlan: next.next > today,
    open: setMonth,
    shift: (by: -1 | 1) => setMonth(shiftPeriodKey(month, by)),
    /** How many months before the current one it is. */
    back: (yearOfKey(current) - yearOfKey(month)) * 12 + monthIndexOfKey(current) - monthIndexOfKey(month),
  };
};
