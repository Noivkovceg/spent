import {useCallback, useRef} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {setTaskDone} from '../../../data/services/taskService';
import {resumeTimer, startSameAgain, startTimer, stopTimer} from '../../../data/services/timeService';
import {durationOf, type TaskData, type TimeEntryData} from '../../../domain/time';
import {appendErrorLog} from '../../../platform/errorLog';
import {navigate} from '../../../platform/navigationUtils';
import {timerNoticeAskedPreference, timerNoticePreference} from '../../../platform/timerPreferences';
import {rerunProducers} from '../../../pro/producers';
import {requestReminderPermission} from '../../../pro/reminders';
import {useUndo} from '../../../ui/context/UndoContext';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import {useOthersGoOn} from '../../../ui/hooks/useOthersGoOn';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';
import {useAskGoOn} from './useAskGoOn';

/** What a timer is started on: a task, words used before, or nothing yet. */
export interface TimerSubject {
  taskId?: string | null;
  title?: string;
  categoryId?: string | null;
}

/** Asks the phone, once, to let the running timer be shown among the notifications. */
const askToShow = (): void => {
  if (timerNoticePreference.get() && !timerNoticeAskedPreference.get()) {
    timerNoticeAskedPreference.set(true);
    requestReminderPermission().catch((error: unknown) => appendErrorLog(error, false));
  }
};

/** Start, stop, go on and tick off, each saying what it did. A failure is told, never swallowed. */
export const useTimerActions = () => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const {offer} = useUndo();
  const formatDuration = useFormatDuration();
  const reportFailure = useReportFailure('time.saveFailed');
  const askGoOn = useAskGoOn();
  const sayOthersGoOn = useOthersGoOn(reportFailure);

  // A second tap while the first is still being written must not start another (M7).
  const starting = useRef(false);
  /** Runs `begin`, which gives the timer it set going, or null when it was let be. */
  const beginOnce = useCallback(
    async (begin: () => Promise<string | null>, another = false) => {
      if (starting.current) {
        return;
      }
      starting.current = true;
      try {
        const id = await begin();
        if (id === null) {
          return;
        }
        askToShow();
        if (!another) {
          await sayOthersGoOn(id);
        }
      } catch (error) {
        await reportFailure(error);
      } finally {
        starting.current = false;
      }
    },
    [reportFailure, sayOthersGoOn],
  );

  /** Starts a timer beside those that run. `another`: that is what the button says, so it is not told again. */
  const start = useCallback(
    (subject: TimerSubject = {}, another = false) => beginOnce(() => startTimer(userId, subject), another),
    [beginOnce, userId],
  );

  /** Goes on with something stopped: as if it never had, or from now. Nothing new begins, so what else runs is not told. */
  const goOn = useCallback(
    (entry: TimeEntryData) =>
      beginOnce(async () => {
        const how = entry.endAt === null ? null : await askGoOn(entry.endAt);
        if (how === 'count') {
          await resumeTimer(entry.id);
          return entry.id;
        }
        return how === 'fresh' ? startSameAgain(userId, entry) : null;
      }, true),
    [askGoOn, beginOnce, userId],
  );

  /** Stops the timer started last, or the one named. */
  const stop = useCallback(
    async (entryId?: string) => {
      try {
        const stopped = await stopTimer(userId, Date.now(), entryId);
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
    },
    [userId, offer, formatDuration, reportFailure, t],
  );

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

  return {start, stop, goOn, tick};
};
