import {useCallback, useSyncExternalStore} from 'react';
import {getUpdateState, subscribeUpdateState, updatesHere} from '../../data/updates';
import {updatesNotNowPreference} from '../../platform/updatePreferences';
import {usePreference} from './usePreference';

/** What is known of a newer Spent, and what this app can do with it. */
export const useUpdates = () => {
  const state = useSyncExternalStore(subscribeUpdateState, getUpdateState);
  return {here: updatesHere(), state};
};

/** The newer version that Today tells of, until it is answered with "Not now"; null for none. */
export const useUpdateNotice = (): {version: string | null; replaces: boolean; notNow: () => void} => {
  const {here, state} = useUpdates();
  const answered = usePreference(updatesNotNowPreference);
  const version = here !== 'none' && state.phase === 'found' && state.version !== answered ? state.version : null;
  const notNow = useCallback(() => updatesNotNowPreference.set(version), [version]);
  return {version, replaces: here === 'install', notNow};
};
