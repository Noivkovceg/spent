import {useCallback} from 'react';
import {askForUpdate, downloadUpdate, installUpdate, stopUpdate} from '../../../data/updates';
import {getAppVersion} from '../../../platform/getVersion';
import {updatesAutoPreference} from '../../../platform/updatePreferences';
import {logRejection} from '../../../platform/errorLog';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useUpdates} from '../../../ui/hooks/useUpdates';
import {useSettingsLinks} from './useSettingsLinks';

/** Everything the Updates page shows and does. */
export const useUpdatePage = () => {
  const {here, state} = useUpdates();
  const {releases} = useSettingsLinks();
  const auto = usePreference(updatesAutoPreference);
  const version = 'version' in state ? state.version : null;
  const ask = useCallback(() => logRejection(askForUpdate()), []);
  const download = useCallback(() => {
    if (version !== null) {
      logRejection(downloadUpdate(version));
    }
  }, [version]);
  const install = useCallback(() => logRejection(installUpdate()), []);
  return {
    /** Whether a newer version can go over this app, or only be shown on its page. */
    replaces: here === 'install',
    state,
    own: getAppVersion(),
    auto,
    setAuto: updatesAutoPreference.set,
    ask,
    download,
    stop: stopUpdate,
    install,
    openPage: releases,
  };
};
