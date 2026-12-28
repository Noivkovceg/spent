import {useCallback, useMemo, useRef, useState} from 'react';
import {getTaskProgress} from '../../../data/services/reviewService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {durationOf, type TaskData} from '../../../domain/time';
import type {TaskProgress} from '../../../domain/taskGroups';
import {appendErrorLog} from '../../../platform/errorLog';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';

const TABLES: readonly WatchedTable[] = ['tasks', 'time_entries'];

/** How far each task in a list is, by its id: its steps and the time spent on it. `now` counts a running timer. */
export const useTaskProgress = (tasks: readonly TaskData[], now: number): ReadonlyMap<string, TaskProgress> => {
  const [found, setFound] = useState<Awaited<ReturnType<typeof getTaskProgress>>>(() => new Map());
  const request = useRef(0);
  // The ids by value: a list read again with the same tasks is the same question.
  const ids = tasks
    .filter(task => task.parentId === null)
    .map(task => task.id)
    .join(' ');
  const read = useCallback(() => {
    const mine = ++request.current;
    getTaskProgress(ids === '' ? [] : ids.split(' '))
      .then(progress => {
        if (mine === request.current) {
          setFound(progress);
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [ids]);
  useFreshWhileFocused(read, TABLES);
  return useMemo(
    () =>
      new Map(
        [...found].map(([id, {spans, ...steps}]): [string, TaskProgress] => [
          id,
          {...steps, usedMs: spans.reduce((sum, entry) => sum + durationOf(entry, now), 0)},
        ]),
      ),
    [found, now],
  );
};
