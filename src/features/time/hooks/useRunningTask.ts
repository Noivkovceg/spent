import {useCallback, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getRunningEntry} from '../../../data/services/timeService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {appendErrorLog} from '../../../platform/errorLog';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';

const TABLES: readonly WatchedTable[] = ['time_entries'];

/** The task the timer runs on, by its id; null when it does not run, or runs on something else. */
export const useRunningTask = (): string | null => {
  const userId = useAppSelector(selectUserId);
  const [taskId, setTaskId] = useState<string | null>(null);
  const request = useRef(0);
  const read = useCallback(() => {
    if (!userId) {
      return;
    }
    const mine = ++request.current;
    getRunningEntry(userId)
      .then(entry => {
        if (mine === request.current) {
          setTaskId(entry?.taskId ?? null);
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId]);
  useFreshWhileFocused(read, TABLES);
  return taskId;
};
