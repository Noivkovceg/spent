import {useCallback, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createTask, getTasks, reorderTasks} from '../../../data/services/taskService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {shiftIsoDay, todayIsoDay} from '../../../domain/dates';
import {daySpan, type TaskData} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {appendErrorLog} from '../../../platform/errorLog';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';
import {useNotDeleted} from '../../../ui/hooks/useNotDeleted';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';

const TABLES: readonly WatchedTable[] = ['tasks'];
/** How long a task ticked off stays in the list. */
const DONE_DAYS = 7;
const NONE: readonly TaskData[] = [];

/** Every open task and those done lately, and what the to-do page can do to them. Null until the first read. */
export const useTaskList = () => {
  const userId = useAppSelector(selectUserId);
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
  const shown = useNotDeleted(tasks ?? NONE);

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

  return {tasks: tasks && shown, add, reorder};
};
