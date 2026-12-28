import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createHabit, deleteHabit, reorderHabits, setHabitArchived} from '../../../data/services/habitService';
import type {HabitData} from '../../../domain/habits';
import {useUndo} from '../../../ui/context/UndoContext';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';
import {READY_HABITS} from '../readyHabits';

/** What the list itself changes: its order, a ready habit taken, one brought back from the archive. */
export const useHabitList = () => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const {offer} = useUndo();
  const reportFailure = useReportFailure('habits.saveFailed');

  const reorder = useCallback(
    async (ids: readonly string[]) => {
      try {
        await reorderHabits(ids);
      } catch (error) {
        await reportFailure(error);
      }
    },
    [reportFailure],
  );

  const takeReady = useCallback(
    async (ready: (typeof READY_HABITS)[number]) => {
      const title = t(ready.title);
      try {
        const id = await createHabit(userId, {
          ...ready.fields,
          title,
          unit: ready.unit ? t(ready.unit) : '',
          icon: ready.icon,
          color: ready.color,
        });
        const message = t('habits.added', {title});
        offer({
          message,
          undoLabel: t('common.undo'),
          announce: message,
          undo: () => deleteHabit(id),
          onFailed: reportFailure,
        });
      } catch (error) {
        await reportFailure(error);
      }
    },
    [offer, reportFailure, t, userId],
  );

  const bringBack = useCallback(
    async (habit: HabitData) => {
      try {
        await setHabitArchived(habit.id, false);
        const message = t('habits.broughtBack', {title: habit.title});
        offer({
          message,
          undoLabel: t('common.undo'),
          announce: message,
          undo: () => setHabitArchived(habit.id, true),
          onFailed: reportFailure,
        });
      } catch (error) {
        await reportFailure(error);
      }
    },
    [offer, reportFailure, t],
  );

  return {reorder, takeReady, bringBack};
};
