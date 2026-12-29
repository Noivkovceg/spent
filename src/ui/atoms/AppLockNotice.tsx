import {useEffect} from 'react';
import {useTranslation} from 'react-i18next';
import {useDialog} from '../context/DialogContext';
import {usePreference} from '../hooks/usePreference';
import {appLockDroppedPreference} from '../../platform/appLockPreference';
import {logRejection} from '../../platform/errorLog';

/**
 * Says, once, that the app's lock went off by itself because the phone has no screen lock any more
 * (data/appLock). Mounted once in App. Renders nothing.
 */
export const AppLockNotice = () => {
  const {showAlert} = useDialog();
  const {t} = useTranslation();
  const dropped = usePreference(appLockDroppedPreference);

  useEffect(() => {
    if (dropped) {
      // Kept until it was read: a dialog cut off by closing the app comes back the next time.
      logRejection(
        showAlert({type: 'warning', message: t('appLock.dropped')}).then(() => appLockDroppedPreference.set(false)),
      );
    }
  }, [dropped, showAlert, t]);

  return null;
};
