import {useCallback, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getRunningEntries} from '../../../data/services/timeService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {appendErrorLog} from '../../../platform/errorLog';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';

const TABLES: readonly WatchedTable[] = ['time_entries'];

/** The tasks a timer runs on, at most two at once: the id of each with that of its running entry. */
export const useRunningTasks = (): ReadonlyMap<string, string> => {
  const userId = useAppSelector(selectUserId);
  const [running, setRunning] = useState<ReadonlyMap<string, string>>(() => new Map());
  const request = useRef(0);
  const read = useCallback(() => {
    if (!userId) {
      return;
    }
    const mine = ++request.current;
    getRunningEntries(userId)
      .then(entries => {
        if (mine === request.current) {
          setRunning(new Map(entries.flatMap(({id, taskId}) => (taskId === null ? [] : [[taskId, id] as const]))));
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId]);
  useFreshWhileFocused(read, TABLES);
  return running;
};
