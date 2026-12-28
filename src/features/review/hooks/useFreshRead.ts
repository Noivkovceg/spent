import {useCallback, useRef, useState} from 'react';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {appendErrorLog} from '../../../platform/errorLog';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';

/**
 * What `load` gives, read again on every return and after every write to `tables`. Null until the
 * first read, and again when `load` changes (another month): a page never shows one month's figures
 * under another's name. `load` must be stable (useCallback).
 */
export const useFreshRead = <T>(load: () => Promise<T | null>, tables: readonly WatchedTable[]): T | null => {
  const [found, setFound] = useState<{of: typeof load; value: T | null} | null>(null);
  const request = useRef(0);
  const read = useCallback(() => {
    const mine = ++request.current;
    load()
      .then(value => {
        if (mine === request.current) {
          setFound({of: load, value});
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [load]);
  useFreshWhileFocused(read, tables);
  return found?.of === load ? found.value : null;
};
