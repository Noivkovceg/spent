import {useCallback, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createTask, deleteTask, getSteps, setTaskDone, updateTask} from '../../../data/services/taskService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {appendErrorLog} from '../../../platform/errorLog';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';

const TABLES: readonly WatchedTable[] = ['tasks'];

/** One step on the form. */
export interface StepItem {
  id: string;
  title: string;
  done: boolean;
}

/**
 * A task's steps. Those of a saved task are written as they are changed, so a tick made here is not
 * lost with the rest of the form; a new task keeps its own until it is saved (`saveFor`).
 */
export const useTaskSteps = (taskId: string | undefined) => {
  const userId = useAppSelector(selectUserId);
  const [steps, setSteps] = useState<readonly StepItem[]>([]);
  /** The words of the next step while they are being typed: Save keeps them too. */
  const [pending, setPending] = useState('');
  const drafts = useRef(0);
  const request = useRef(0);
  const reportFailure = useReportFailure('tasks.saveFailed');

  const read = useCallback(() => {
    if (taskId === undefined) {
      return;
    }
    const mine = ++request.current;
    getSteps(taskId)
      .then(found => {
        if (mine === request.current) {
          setSteps(found.map(({id, title, doneAt}) => ({id, title, done: doneAt !== null})));
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [taskId]);
  useFreshWhileFocused(read, TABLES);

  /** Changes the list at once; a saved task's step is written too, and read again if that fails. */
  const change = useCallback(
    async (next: (steps: readonly StepItem[]) => readonly StepItem[], write: () => Promise<unknown>) => {
      setSteps(next);
      if (taskId === undefined) {
        return;
      }
      try {
        await write();
      } catch (error) {
        read();
        await reportFailure(error);
      }
    },
    [taskId, read, reportFailure],
  );

  const add = useCallback(async () => {
    const title = pending.trim();
    if (title === '') {
      return;
    }
    setPending('');
    const id = `new ${++drafts.current}`;
    await change(
      list => [...list, {id, title, done: false}],
      () => createTask(userId, {title, parentId: taskId ?? null}),
    );
  }, [pending, change, userId, taskId]);
  const toggle = useCallback(
    (step: StepItem) =>
      change(
        list => list.map(one => (one.id === step.id ? {...one, done: !step.done} : one)),
        () => setTaskDone(step.id, !step.done),
      ),
    [change],
  );
  const rename = useCallback(
    async (step: StepItem, words: string) => {
      const title = words.trim();
      if (title !== '' && title !== step.title) {
        await change(
          list => list.map(one => (one.id === step.id ? {...one, title} : one)),
          () => updateTask(step.id, {title}),
        );
      }
    },
    [change],
  );
  const remove = useCallback(
    (step: StepItem) =>
      change(
        list => list.filter(one => one.id !== step.id),
        () => deleteTask(step.id),
      ),
    [change],
  );

  /**
   * Writes what is not written yet, under the task `parentId`: a new task's steps, and the one still
   * being typed. Those a failed save already wrote are not made twice.
   */
  const saveFor = useCallback(
    async (parentId: string) => {
      const written = await getSteps(parentId);
      const typed = pending.trim();
      const last = typed === '' ? [] : [{title: typed, done: false}];
      const waiting =
        taskId === undefined
          ? [...steps, ...last].slice(written.length)
          : last.filter(({title}) => !written.some(step => step.title === title));
      for (const {title, done} of waiting) {
        const id = await createTask(userId, {title, parentId});
        if (done) {
          await setTaskDone(id, true);
        }
      }
    },
    [steps, pending, taskId, userId],
  );

  return {steps, pending, setPending, add, toggle, rename, remove, saveFor};
};
