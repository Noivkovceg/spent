import {useCallback, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {hasScreenTime, screenTimeAllowed} from '../../../data/screenTime';
import {getBlockRules} from '../../../data/services/blockService';
import {hasExpenseBefore} from '../../../data/services/expenseService';
import {getHabits} from '../../../data/services/habitService';
import {getRecentTitles} from '../../../data/services/timeService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {shiftIsoDay, todayIsoDay} from '../../../domain/dates';
import {appendErrorLog} from '../../../platform/errorLog';
import {gettingStartedHiddenPreference} from '../../../platform/gettingStarted';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';
import {usePreference} from '../../../ui/hooks/usePreference';

const TABLES: readonly WatchedTable[] = ['time_entries', 'expenses', 'block_rules', 'habits'];

/** What a new user has tried so far. */
export type FirstSteps = Record<'timed' | 'spent' | 'week' | 'habit' | 'phone', boolean>;

const readSteps = async (userId: string): Promise<FirstSteps> => {
  const [timed, spent, week, habits, phone] = await Promise.all([
    getRecentTitles(userId, 1),
    hasExpenseBefore(userId, shiftIsoDay(todayIsoDay(), 1)),
    getBlockRules(userId),
    getHabits(userId, true),
    screenTimeAllowed(),
  ]);
  return {
    timed: timed.length > 0,
    spent,
    week: week.length > 0,
    habit: habits.length > 0,
    // Nothing to allow where the phone cannot be asked.
    phone: phone || !hasScreenTime(),
  };
};

/** The first steps while the card about them is wanted; null when it is put away, done with, or not read yet. */
export const useGettingStarted = (): {steps: FirstSteps | null; hide: () => void} => {
  const userId = useAppSelector(selectUserId);
  const hidden = usePreference(gettingStartedHiddenPreference);
  const [steps, setSteps] = useState<FirstSteps | null>(null);
  const read = useCallback(() => {
    if (!userId || hidden) {
      return;
    }
    readSteps(userId)
      .then(found => {
        setSteps(found);
        if (Object.values(found).every(Boolean)) {
          gettingStartedHiddenPreference.set(true);
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId, hidden]);
  useFreshWhileFocused(read, TABLES);
  const hide = useCallback(() => gettingStartedHiddenPreference.set(true), []);
  return {steps: hidden ? null : steps, hide};
};
