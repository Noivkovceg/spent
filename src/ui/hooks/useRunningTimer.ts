import {createContext, useContext, useEffect, useState} from 'react';
import {useAppSelector} from '../../store/hooks';
import {selectUserId} from '../../store/slices/userIdSlice';
import {observeTables} from '../../data/services/tableChanges';
import {getRunningEntry} from '../../data/services/timeService';
import type {TimeEntryData} from '../../domain/time';
import {appendErrorLog} from '../../platform/errorLog';

/**
 * The running timer, for what stands outside every screen (the strip over the tab bar): followed all
 * the time, not only while a screen is looked at. The navigator reads it once and hands it down.
 */
export const useFollowRunningTimer = (): TimeEntryData | null => {
  const userId = useAppSelector(selectUserId);
  const [running, setRunning] = useState<TimeEntryData | null>(null);
  useEffect(() => {
    if (!userId) {
      setRunning(null);
      return undefined;
    }
    let request = 0;
    // Emits once at once: the first read.
    const changes = observeTables(['time_entries']).subscribe(() => {
      const mine = ++request;
      getRunningEntry(userId)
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

export const RunningTimerContext = createContext<TimeEntryData | null>(null);

export const useRunningTimer = (): TimeEntryData | null => useContext(RunningTimerContext);
