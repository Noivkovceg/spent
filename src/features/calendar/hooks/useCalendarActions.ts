import {useCallback, useRef} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createTask, deleteTask, setTaskDone, updateTask} from '../../../data/services/taskService';
import {startTimer} from '../../../data/services/timeService';
import {minuteOf} from '../../../domain/dayLayout';
import type {FreeTimeIdea} from '../../../domain/freeTime';
import {MINUTE_MS, type TaskData} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {rerunProducers} from '../../../pro/producers';
import {useUndo} from '../../../ui/context/UndoContext';
import {useOthersGoOn} from '../../../ui/hooks/useOthersGoOn';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';

/** What an idea for free time is called, whichever kind it is. */
export const ideaTitle = (idea: FreeTimeIdea): string => (idea.kind === 'habit' ? idea.habit.title : idea.task.title);

/** What the calendar writes itself: a task ticked off, an idea put into the day or started. */
export const useCalendarActions = () => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const {offer} = useUndo();
  const reportFailure = useReportFailure('schedule.saveFailed');
  const sayOthersGoOn = useOthersGoOn(reportFailure);
  // Two taps in one frame must not plan or start a thing twice.
  const busy = useRef(false);

  /** Does `write`, then offers to take it back. */
  const doOnce = useCallback(
    async (write: () => Promise<{message: string; undo: () => Promise<void>} | null>) => {
      if (busy.current) {
        return;
      }
      busy.current = true;
      try {
        const done = await write();
        if (done) {
          offer({
            message: done.message,
            undoLabel: t('common.undo'),
            announce: done.message,
            undo: done.undo,
            onFailed: reportFailure,
          });
        }
      } catch (error) {
        await reportFailure(error);
      } finally {
        busy.current = false;
      }
    },
    [offer, reportFailure, t],
  );

  const tick = useCallback(
    (task: TaskData) =>
      doOnce(async () => {
        const done = task.doneAt === null;
        const set = async (to: boolean) => {
          await setTaskDone(task.id, to);
          await rerunProducers();
        };
        await set(done);
        return done ? {message: t('tasks.done', {title: task.title}), undo: () => set(false)} : null;
      }),
    [doOnce, t],
  );

  /** Gives an idea its time on `day`: a task of no day gets one, a habit becomes a task for once. */
  const planIdea = useCallback(
    (idea: FreeTimeIdea, day: IsoDay, at: number) =>
      doOnce(async () => {
        const plan = {plannedDay: day, startMinute: minuteOf(at), minutes: Math.round(idea.ms / MINUTE_MS)};
        const message = t('schedule.planned', {
          title: ideaTitle(idea),
          time: formatDisplayDate(new Date(at), 'time'),
        });
        if (idea.kind === 'task') {
          const {id, minutes} = idea.task;
          await updateTask(id, plan);
          await rerunProducers();
          return {
            message,
            undo: async () => {
              await updateTask(id, {plannedDay: null, startMinute: null, minutes});
              await rerunProducers();
            },
          };
        }
        const {title, categoryId} = idea.habit;
        const id = await createTask(userId, {title, categoryId, ...plan});
        await rerunProducers();
        return {
          message,
          undo: async () => {
            await deleteTask(id);
            await rerunProducers();
          },
        };
      }),
    [doOnce, t, userId],
  );

  const startIdea = useCallback(
    (idea: FreeTimeIdea) =>
      doOnce(async () => {
        const id = await startTimer(
          userId,
          idea.kind === 'task'
            ? {taskId: idea.task.id}
            : {title: idea.habit.timerTitle || idea.habit.title, categoryId: idea.habit.categoryId},
        );
        await sayOthersGoOn(id);
        return null;
      }),
    [doOnce, sayOthersGoOn, userId],
  );

  return {tick, planIdea, startIdea};
};
