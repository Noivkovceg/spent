import {useCallback, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createHabit, deleteHabit, setHabitArchived, updateHabit} from '../../../data/services/habitService';
import type {HabitData, HabitKind} from '../../../domain/habits';
import {useDialog} from '../../../ui/context/DialogContext';
import {useCategoryChoice} from '../../../ui/hooks/useCategoryChoice';
import {leaveSaved} from '../../../ui/hooks/useDiscardGuard';
import {useReportSaveFailure} from '../../../ui/hooks/useReportFailure';
import {draftOf, draftProblem, fieldsOf, withKind, type HabitDraft} from '../habitForm';
import {READY_HABITS} from '../readyHabits';
import {useAskForReminders} from './useAskForReminders';

/** A new habit's colour until another is picked: a different one each time the form opens. */
const nextColor = (): string => READY_HABITS[Math.floor(Math.random() * READY_HABITS.length)]?.color ?? '#4588BB';

/** State, save, archive and delete for a habit: `habit` null to make a new one. */
export const useHabitForm = (habit: HabitData | null) => {
  const {t} = useTranslation();
  const {showDialog} = useDialog();
  const userId = useAppSelector(selectUserId);
  const [draft, setDraft] = useState<HabitDraft>(() => draftOf(habit, nextColor()));
  const set = useCallback((patch: Partial<HabitDraft>) => setDraft(current => ({...current, ...patch})), []);
  const setKind = useCallback((kind: HabitKind) => setDraft(current => withKind(current, kind)), []);
  const category = useCategoryChoice(draft.title, habit?.categoryId ?? null, Boolean(habit));
  const {categoryId} = category;
  const problem = draftProblem(draft, categoryId);
  const reportSaveFailure = useReportSaveFailure('habits.saveFailed');
  const saving = useRef(false);

  const askForReminders = useAskForReminders();
  const habitId = habit?.id;
  const save = useCallback(async () => {
    if (draftProblem(draft, categoryId) !== null || saving.current) {
      return;
    }
    saving.current = true;
    const fields = fieldsOf(draft, categoryId);
    try {
      if (habitId === undefined) {
        await createHabit(userId, fields);
      } else {
        await updateHabit(habitId, fields);
      }
      if (fields.reminderMinute !== null) {
        await askForReminders();
      }
    } catch (error) {
      saving.current = false;
      await reportSaveFailure(error);
      return;
    }
    leaveSaved();
  }, [draft, categoryId, habitId, userId, askForReminders, reportSaveFailure]);

  const archived = habit !== null && habit.archivedAt !== null;
  const archive = useCallback(async () => {
    if (habitId === undefined) {
      return;
    }
    try {
      await setHabitArchived(habitId, !archived);
    } catch (error) {
      await reportSaveFailure(error);
      return;
    }
    leaveSaved();
  }, [archived, habitId, reportSaveFailure]);

  const remove = useCallback(async () => {
    if (habitId === undefined) {
      return;
    }
    const confirmed = await showDialog({
      type: 'warning',
      tone: 'danger',
      message: t('habits.deleteConfirm'),
      okLabel: t('common.delete'),
    });
    if (!confirmed) {
      return;
    }
    try {
      await deleteHabit(habitId);
    } catch (error) {
      await reportSaveFailure(error);
      return;
    }
    // Its own page is under the form and has nothing left to show (HabitScreen closes itself).
    leaveSaved();
  }, [habitId, reportSaveFailure, showDialog, t]);

  return {draft, set, setKind, category, problem, archived, save, archive, remove};
};
