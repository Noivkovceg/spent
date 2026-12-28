import {useCallback, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';

/**
 * The time now, told again every `everyMs` while the screen is focused; null stands still. Read it in
 * the smallest component that shows it: whatever reads it draws again on every tick.
 */
export const useNow = (everyMs: number | null): number => {
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      if (everyMs === null) {
        return undefined;
      }
      const timer = setInterval(() => setNow(Date.now()), everyMs);
      return () => clearInterval(timer);
    }, [everyMs]),
  );
  return now;
};
