import {useEffect, useSyncExternalStore} from 'react';
import {getLockCover, startAppLock, subscribeLockCover, unlock, type LockCover} from '../../data/appLock';

const askNow = (): void => {
  void unlock();
};

/** For the one view that draws the lock (molecules/AppLock): what it covers now, followed while mounted. */
export const useAppLock = (): {cover: LockCover; unlock: () => void} => {
  useEffect(startAppLock, []);
  return {cover: useSyncExternalStore(subscribeLockCover, getLockCover, getLockCover), unlock: askNow};
};
