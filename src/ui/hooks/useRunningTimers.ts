import {createContext, useContext, useEffect, useState} from 'react';
import {useAppSelector} from '../../store/hooks';
import {selectUserId} from '../../store/slices/userIdSlice';
import {observeTables} from '../../data/services/tableChanges';
import {getRunningEntries} from '../../data/services/timeService';
import type {TimeEntryData} from '../../domain/time';
import {appendErrorLog} from '../../platform/errorLog';

const NONE: readonly TimeEntryData[] = [];

/**
 * The running timers, the one started last first, for what stands outside every screen (the strip over the tab bar): followed all
 * the time, not only while a screen is looked at. The navigator reads it once and hands it down.
 */
export const useFollowRunningTimers = (): readonly TimeEntryData[] => {
  const userId = useAppSelector(selectUserId);
  const [running, setRunning] = useState<readonly TimeEntryData[]>(NONE);
  useEffect(() => {
    if (!userId) {
      setRunning(NONE);
      return undefined;
    }
    let request = 0;
    // Emits once at once: the first read.
    const changes = observeTables(['time_entries']).subscribe(() => {
      const mine = ++request;
      getRunningEntries(userId)
        .then(found => {
          if (mine === request) {
            setRunning(found);
          }
        })
        .catch((error: unknown) => appendErrorLog(error, false));
    });
    return () => {
      request++;
      changes.unsubscribe();
    };
  }, [userId]);
  return running;
};

export const RunningTimersContext = createContext<readonly TimeEntryData[]>(NONE);

export const useRunningTimers = (): readonly TimeEntryData[] => useContext(RunningTimersContext);
