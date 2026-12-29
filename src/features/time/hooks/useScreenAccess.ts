import {useCallback, useEffect, useState} from 'react';
import {AppState} from 'react-native';
import {openScreenTimeAccess, screenTimeAllowed} from '../../../data/screenTime';
import {appendErrorLog, logRejection} from '../../../platform/errorLog';

/**
 * Whether Spent may read the phone's screen time; null until known. It is allowed on a page of the phone's
 * settings, so it is asked again on every way back.
 */
export const useScreenAccess = (): {allowed: boolean | null; ask: () => void} => {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    let gone = false;
    const look = () =>
      screenTimeAllowed()
        .then(answer => {
          if (!gone) {
            setAllowed(answer);
          }
        })
        .catch((error: unknown) => appendErrorLog(error, false));
    void look();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void look();
      }
    });
    return () => {
      gone = true;
      subscription.remove();
    };
  }, []);
  const ask = useCallback(() => logRejection(openScreenTimeAccess()), []);
  return {allowed, ask};
};
