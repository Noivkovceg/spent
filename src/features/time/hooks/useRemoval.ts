import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {deleteTask} from '../../../data/services/taskService';
import {deleteTimeEntry, resumeTimer, stopTimer} from '../../../data/services/timeService';
import {durationOf, type TaskData, type TimeEntryData} from '../../../domain/time';
import {rerunProducers} from '../../../pro/producers';
import {useUndo} from '../../../ui/context/UndoContext';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';

/**
 * Deletes a task or a stretch of time, from its row or its page. Neither is gone until the strip is:
 * Undo keeps it as it was, with all that hangs on it. `leaving`: from its own page, which then closes.
 */
export const useRemoval = (leaving = false) => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const {offer} = useUndo();
  const formatDuration = useFormatDuration();
  const reportTask = useReportFailure('tasks.saveFailed');
  const reportEntry = useReportFailure('time.saveFailed');

  const removeTask = useCallback(
    ({id, title}: Pick<TaskData, 'id' | 'title'>) => {
      const message = t('tasks.deleted', {title});
      offer({
        message,
        undoLabel: t('common.undo'),
        announce: message,
        hides: id,
        commit: async () => {
          await deleteTask(id);
          await rerunProducers();
        },
        onFailed: reportTask,
        leaving,
      });
    },
    [leaving, offer, reportTask, t],
  );

  /** False when it runs and could not be stopped: nothing was done then. */
  const removeEntry = useCallback(
    async (entry: TimeEntryData): Promise<boolean> => {
      const now = Date.now();
      const runs = entry.endAt === null;
      if (runs) {
        // Stopped at once: the widgets show it no more, and the same thing can be started anew meanwhile.
        try {
          await stopTimer(userId, now, entry.id);
        } catch (error) {
          await reportEntry(error);
          return false;
        }
      }
      const message = t('time.deleted', {
        title: entry.title || t('time.noName'),
        length: formatDuration(durationOf(entry, now)),
      });
      offer({
        message,
        undoLabel: t('common.undo'),
        announce: message,
        hides: entry.id,
        commit: () => deleteTimeEntry(entry.id),
        undo: runs ? () => resumeTimer(entry.id) : undefined,
        onFailed: reportEntry,
        leaving,
      });
      return true;
    },
    [formatDuration, leaving, offer, reportEntry, t, userId],
  );

  return {removeTask, removeEntry};
};
