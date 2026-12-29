import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {changeAppLock, hasAppLock} from '../../../data/appLock';
import {appLockPreference} from '../../../platform/appLockPreference';
import {logRejection} from '../../../platform/errorLog';
import {useDialog} from '../../../ui/context/DialogContext';
import {usePreference} from '../../../ui/hooks/usePreference';

/** Settings' "Lock Spent": the switch moves only once the phone's own lock was passed, on and off alike. */
export const useAppLockSetting = () => {
  const {t} = useTranslation();
  const {showAlert} = useDialog();
  const change = useCallback(
    async (on: boolean): Promise<void> => {
      const answer = await changeAppLock(on);
      if (answer === 'noScreenLock') {
        await showAlert({type: 'info', message: t('appLock.noScreenLock')});
      } else if (answer === 'failed') {
        await showAlert({type: 'error', message: t('appLock.failed')});
      }
    },
    [showAlert, t],
  );
  return {
    offered: hasAppLock(),
    on: usePreference(appLockPreference),
    set: useCallback((on: boolean) => logRejection(change(on)), [change]),
  };
};
