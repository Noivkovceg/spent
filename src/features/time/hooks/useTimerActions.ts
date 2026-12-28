import {useCallback, useRef} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {setTaskDone} from '../../../data/services/taskService';
import {resumeTimer, startTimer, stopTimer} from '../../../data/services/timeService';
import {durationOf, type TaskData} from '../../../domain/time';
import {navigate} from '../../../platform/navigationUtils';
import {rerunProducers} from '../../../pro/producers';
import {useUndo} from '../../../ui/context/UndoContext';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';

/** What a timer is started on: a task, words used before, or nothing yet. */
export interface TimerSubject {
  taskId?: string | null;
  title?: string;
  categoryId?: string | null;
}

/** Start, stop and tick off, each saying what it did. A failure is told, never swallowed. */
export const useTimerActions = () => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const {offer} = useUndo();
  const formatDuration = useFormatDuration();
  const reportFailure = useReportFailure('time.saveFailed');

  // A second tap while the first is still being written must not cut it off and start another (M7).
  const starting = useRef(false);
  const start = useCallback(
    async (subject: TimerSubject = {}) => {
      if (starting.current) {
        return;
      }
      starting.current = true;
      try {
        await startTimer(userId, subject);
      } catch (error) {
        await reportFailure(error);
      } finally {
        starting.current = false;
      }
    },
    [userId, reportFailure],
  );

  const stop = useCallback(async () => {
    try {
      const stopped = await stopTimer(userId);
      if (!stopped) {
        return;
      }
      if (stopped.title === '') {
        // A timer started without a name asks for it now, with its times to correct.
        navigate('TimeEntryScreen', {entryId: stopped.id, finish: true});
        return;
      }
      const message = t('time.stopped', {
        title: stopped.title,
        length: formatDuration(durationOf(stopped, Date.now())),
      });
      offer({
        message,
        undoLabel: t('time.keepRunning'),
        announce: message,
        undo: () => resumeTimer(stopped.id),
        onFailed: reportFailure,
      });
    } catch (error) {
      await reportFailure(error);
    }
  }, [userId, offer, formatDuration, reportFailure, t]);

  const tick = useCallback(
    async (task: TaskData) => {
      const done = task.doneAt === null;
      // A task ticked off is not reminded of any more, and its next round is.
      const write = async (to: boolean) => {
        await setTaskDone(task.id, to);
        await rerunProducers();
      };
      try {
        await write(done);
      } catch (error) {
        await reportFailure(error);
        return;
      }
      if (done) {
        const message = t('tasks.done', {title: task.title});
        offer({
          message,
          undoLabel: t('common.undo'),
          announce: message,
          undo: () => write(false),
          onFailed: reportFailure,
        });
      }
    },
    [offer, reportFailure, t],
  );

  return {start, stop, tick};
};
