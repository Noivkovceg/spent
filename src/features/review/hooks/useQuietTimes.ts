import {useCallback, useMemo} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getBlockRules, getBlocks} from '../../../data/services/blockService';
import {getHabitEntries, getHabits, updateHabit} from '../../../data/services/habitService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {getEntriesIn} from '../../../data/services/timeService';
import {placeBlocks} from '../../../domain/blocks';
import {shiftIsoDay} from '../../../domain/dates';
import {windowOf} from '../../../domain/goalProgress';
import {daysOf} from '../../../domain/period';
import {
  quietSuggestions,
  quietTimes,
  readDismissals,
  writeDismissals,
  type QuietSuggestion,
} from '../../../domain/quietTimes';
import {spanOf} from '../../../domain/time';
import {quietTimesDismissedPreference} from '../../../platform/quietTimesPreference';
import {rerunProducers} from '../../../pro/producers';
import {useUndo} from '../../../ui/context/UndoContext';
import {useAskForReminders} from '../../../ui/hooks/useAskForReminders';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';

const TABLES: readonly WatchedTable[] = ['habits', 'habit_entries', 'time_entries', 'block_rules', 'blocks'];
/** Four weeks: every weekday has four chances to be quiet. */
const DAYS_BACK = 28;

/** The habits that fit a time that is usually free, and the two answers to each. */
export const useQuietTimes = (timeText: (minute: number) => string) => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const today = useToday();
  const dismissed = usePreference(quietTimesDismissedPreference);
  const {offer} = useUndo();
  const reportFailure = useReportFailure('review.saveFailed');
  const askForReminders = useAskForReminders();

  const load = useCallback(async () => {
    if (!userId) {
      return null;
    }
    const habits = await getHabits(userId);
    if (habits.length === 0) {
      return null;
    }
    const period = {start: shiftIsoDay(today, -DAYS_BACK), next: today};
    const yesterday = shiftIsoDay(today, -1);
    const days = daysOf(period);
    const [entries, rules, blocks, kept] = await Promise.all([
      getEntriesIn(userId, windowOf(period)),
      getBlockRules(userId),
      getBlocks(userId, period.start, yesterday),
      getHabitEntries(userId, period.start, yesterday),
    ]);
    const now = Date.now();
    const spans = entries.map(entry => spanOf(entry, now));
    return {habits, kept, quiet: quietTimes(spans, placeBlocks(rules, blocks, days), days)};
  }, [userId, today]);
  const read = useFreshRead(load, TABLES);
  const suggestions = useMemo(
    () => (read ? quietSuggestions(read.quiet, read.habits, read.kept, readDismissals(dismissed)) : []),
    [read, dismissed],
  );

  /** Reminds of the habit when the quiet time begins, on its days; Undo takes the reminder away again. */
  const accept = async ({habitId, title, start, days}: QuietSuggestion) => {
    const habit = read?.habits.find(one => one.id === habitId);
    if (!habit) {
      return;
    }
    const remind = async (patch: {reminderMinute: number | null; reminderDays: number}) => {
      await updateHabit(habitId, patch);
      await rerunProducers();
    };
    try {
      await remind({reminderMinute: start, reminderDays: days});
    } catch (error) {
      await reportFailure(error);
      return;
    }
    const message = t('review.quietAccepted', {habit: title, time: timeText(start)});
    offer({
      message,
      undoLabel: t('review.undoQuiet', {habit: title}),
      announce: message,
      undo: () => remind({reminderMinute: habit.reminderMinute, reminderDays: habit.reminderDays}),
      onFailed: reportFailure,
    });
    await askForReminders();
  };

  /** Never this habit at this time again; Undo lets it be suggested as before. */
  const dismiss = ({habitId, title, start}: QuietSuggestion) => {
    const before = quietTimesDismissedPreference.get();
    quietTimesDismissedPreference.set(writeDismissals([...readDismissals(before), {habitId, start}]));
    const message = t('review.quietDismissed', {habit: title});
    offer({
      message,
      undoLabel: t('review.undoQuiet', {habit: title}),
      announce: message,
      undo: async () => {
        quietTimesDismissedPreference.set(before);
      },
      onFailed: reportFailure,
    });
  };

  return {suggestions, accept, dismiss};
};
