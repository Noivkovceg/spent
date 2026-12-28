import {useCallback, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createTask, getTasks, reorderTasks, updateTask} from '../../../data/services/taskService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {shiftIsoDay, todayIsoDay} from '../../../domain/dates';
import {daySpan, type TaskData} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {appendErrorLog} from '../../../platform/errorLog';
import {rerunProducers} from '../../../pro/producers';
import {useUndo} from '../../../ui/context/UndoContext';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';

const TABLES: readonly WatchedTable[] = ['tasks'];
/** How long a task ticked off stays in the list. */
const DONE_DAYS = 7;

/** Every open task and those done lately, and what the to-do page can do to them. Null until the first read. */
export const useTaskList = () => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const {offer} = useUndo();
  const reportFailure = useReportFailure('tasks.saveFailed');
  const [tasks, setTasks] = useState<readonly TaskData[] | null>(null);
  const request = useRef(0);
  const read = useCallback(() => {
    if (!userId) {
      return;
    }
    const mine = ++request.current;
    getTasks(userId, daySpan(shiftIsoDay(todayIsoDay(), -DONE_DAYS)).start)
      .then(found => {
        if (mine === request.current) {
          setTasks(found);
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId]);
  useFreshWhileFocused(read, TABLES);

  /** Adds one by its name. False when it could not be saved, so the words are kept. */
  const add = useCallback(
    async (title: string, plannedDay: IsoDay | null): Promise<boolean> => {
      try {
        await createTask(userId, {title, plannedDay});
        return true;
      } catch (error) {
        await reportFailure(error);
        return false;
      }
    },
    [userId, reportFailure],
  );

  /** Moves tasks to today, and offers their old days back. */
  const moveToToday = useCallback(
    async (late: readonly TaskData[]) => {
      const today = todayIsoDay();
      const moveAll = async (dayOf: (task: TaskData) => IsoDay | null) => {
        for (const task of late) {
          await updateTask(task.id, {plannedDay: dayOf(task)});
        }
        await rerunProducers();
      };
      try {
        await moveAll(() => today);
      } catch (error) {
        await reportFailure(error);
        return;
      }
      const message = t('tasks.movedToToday', {count: late.length});
      offer({
        message,
        undoLabel: t('tasks.undoMove'),
        announce: message,
        undo: () => moveAll(task => task.plannedDay),
        onFailed: reportFailure,
      });
    },
    [offer, reportFailure, t],
  );

  const reorder = useCallback(
    async (ids: readonly string[]) => {
      try {
        await reorderTasks(ids);
      } catch (error) {
        await reportFailure(error);
      }
    },
    [reportFailure],
  );

  return {tasks, add, moveToToday, reorder};
};
