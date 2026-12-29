import {useEffect, useRef} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createMonthGoal, type MonthGoalFields} from '../../../data/services/goalService';
import type {GoalNow} from '../../../domain/goalProgress';
import type {MonthGoalData} from '../../../domain/goals';
import {isGoalSet} from '../../../domain/monthFindings';
import type {PaidThing} from '../../../domain/swap';
import {expenseDescriptionSchema} from '../../../i18n/validationSchema';
import {logRejection} from '../../../platform/errorLog';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';

interface SwapGoal {
  /** The goal as it would be, or as it is once there is one for the same thing. */
  goal: Pick<MonthGoalData, 'kind' | 'direction' | 'target' | 'title' | 'categoryId'>;
  isSet: boolean;
  /** Sets it, as it stands. */
  set: () => void;
}

/** What a swap is as goals for `month`: at most so many of the one, and at least so many of the other. */
export const useSwapGoals = (month: string, goals: readonly GoalNow[]) => {
  const userId = useAppSelector(selectUserId);
  const reportFailure = useReportFailure('review.saveFailed');
  /** One tap, one goal: the next waits until the first is read back. */
  const saving = useRef(false);
  useEffect(() => {
    saving.current = false;
  }, [goals]);

  const save = async (fields: MonthGoalFields) => {
    if (saving.current) {
      return;
    }
    saving.current = true;
    try {
      await createMonthGoal(userId, month, fields);
    } catch (error) {
      saving.current = false;
      await reportFailure(error);
    }
  };
  const goalOf = (direction: MonthGoalFields['direction'], thing: PaidThing, target: number): SwapGoal => {
    const {name: title, categoryId, times: baseline} = thing;
    const fields: MonthGoalFields = {kind: 'count', direction, title, categoryId, habitId: null, target, baseline};
    const known = goals.find(({goal}) => isGoalSet(fields, [goal]))?.goal;
    return {goal: known ?? fields, isSet: known !== undefined, set: () => logRejection(save(fields))};
  };
  return {
    less: (from: PaidThing, times: number): SwapGoal => goalOf('atMost', from, from.times - times),
    /** Null for something free: it leaves no payment to count, so a goal of more of it would never move. */
    more: (to: PaidThing, times: number): SwapGoal | null =>
      to.each && expenseDescriptionSchema.isValid(to.name) ? goalOf('atLeast', to, to.times + times) : null,
  };
};
