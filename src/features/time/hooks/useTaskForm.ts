import {useCallback, useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createTask, deleteTask, updateTask} from '../../../data/services/taskService';
import {getEntriesOfTask} from '../../../data/services/timeService';
import {durationOf, type TaskData} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {appendErrorLog} from '../../../platform/errorLog';
import {useDialog} from '../../../ui/context/DialogContext';
import {leaveSaved} from '../../../ui/hooks/useDiscardGuard';
import {useReportSaveFailure} from '../../../ui/hooks/useReportFailure';
import {useCategoryChoice} from '../../../ui/hooks/useCategoryChoice';

/** State and save for a task: `task` null to make a new one. */
export const useTaskForm = (task: TaskData | null) => {
  const {t} = useTranslation();
  const {showDialog} = useDialog();
  const userId = useAppSelector(selectUserId);
  const [title, setTitle] = useState(task?.title ?? '');
  const [note, setNote] = useState(task?.note ?? '');
  const [plannedDay, setPlannedDay] = useState<IsoDay | null>(task?.plannedDay ?? null);
  /** The time spent on it so far, in ms; null until it is read, or for a new task. */
  const [spentMs, setSpentMs] = useState<number | null>(null);
  const category = useCategoryChoice(title, task?.categoryId ?? null, Boolean(task));

  const taskId = task?.id;
  useEffect(() => {
    if (taskId === undefined) {
      return undefined;
    }
    let live = true;
    getEntriesOfTask(taskId)
      .then(entries => {
        if (live) {
          const now = Date.now();
          setSpentMs(entries.reduce((sum, entry) => sum + durationOf(entry, now), 0));
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
    return () => {
      live = false;
    };
  }, [taskId]);

  const reportSaveFailure = useReportSaveFailure('tasks.saveFailed');
  const saving = useRef(false);
  const {categoryId} = category;
  const save = useCallback(async () => {
    if (title.trim() === '' || saving.current) {
      return;
    }
    saving.current = true;
    const fields = {title, note: note.trim(), categoryId, plannedDay};
    try {
      if (taskId === undefined) {
        await createTask(userId, fields);
      } else {
        await updateTask(taskId, fields);
      }
    } catch (error) {
      saving.current = false;
      await reportSaveFailure(error);
      return;
    }
    leaveSaved();
  }, [title, note, categoryId, plannedDay, taskId, userId, reportSaveFailure]);

  const remove = useCallback(async () => {
    if (taskId === undefined) {
      return;
    }
    const confirmed = await showDialog({
      type: 'warning',
      tone: 'danger',
      message: t('tasks.deleteConfirm'),
      okLabel: t('common.delete'),
    });
    if (!confirmed) {
      return;
    }
    try {
      await deleteTask(taskId);
    } catch (error) {
      await reportSaveFailure(error);
      return;
    }
    leaveSaved();
  }, [taskId, showDialog, t, reportSaveFailure]);

  return {title, setTitle, note, setNote, plannedDay, setPlannedDay, category, spentMs, save, remove};
};
