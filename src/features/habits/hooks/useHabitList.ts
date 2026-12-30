import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {SheetManager} from 'react-native-actions-sheet';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createHabit, deleteHabit, reorderHabits, setHabitArchived} from '../../../data/services/habitService';
import type {HabitData} from '../../../domain/habits';
import {logRejection} from '../../../platform/errorLog';
import {navigate} from '../../../platform/navigationUtils';
import {useUndo} from '../../../ui/context/UndoContext';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';
import {READY_HABITS} from '../readyHabits';

/** What the list itself changes: its order, a ready habit taken, one put in the archive or brought back. */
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

  const setArchived = useCallback(
    async (habit: HabitData, archived: boolean) => {
      try {
        await setHabitArchived(habit.id, archived);
        const message = t(archived ? 'habits.archived' : 'habits.broughtBack', {title: habit.title});
        offer({
          message,
          undoLabel: t('common.undo'),
          announce: message,
          undo: () => setHabitArchived(habit.id, !archived),
          onFailed: reportFailure,
        });
      } catch (error) {
        await reportFailure(error);
      }
    },
    [offer, reportFailure, t],
  );

  const bringBack = useCallback((habit: HabitData) => setArchived(habit, false), [setArchived]);

  /** A habit held down: everything that can be done with it, in one menu. */
  const openMenu = useCallback(
    (habit: HabitData) => {
      void SheetManager.show('row-actions-sheet', {
        payload: {
          title: habit.title,
          onEdit: () => navigate('HabitFormScreen', {habitId: habit.id}),
          extraActions: [
            {
              name: 'open',
              label: t('habits.openHistory'),
              icon: 'bar-chart-3',
              onPress: () => navigate('HabitScreen', {habitId: habit.id}),
            },
            {
              name: 'archive',
              label: t('habits.archive'),
              icon: 'archive',
              onPress: () => logRejection(setArchived(habit, true)),
            },
          ],
        },
      });
    },
    [setArchived, t],
  );

  return {reorder, takeReady, bringBack, openMenu};
};
