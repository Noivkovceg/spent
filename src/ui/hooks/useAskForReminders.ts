import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {remindersAskedPreference} from '../../platform/proNotices';
import {reminderPermission, requestReminderPermission} from '../../pro/reminders';
import {useDialog} from '../context/DialogContext';

/**
 * Asks to show reminders after the first thing saved with one, once per install, and says what a
 * refusal means then. Later saves do not ask or explain again.
 */
export const useAskForReminders = (): (() => Promise<void>) => {
  const {t} = useTranslation();
  const {showAlert} = useDialog();
  return useCallback(async () => {
    if (remindersAskedPreference.get() || (await reminderPermission()) === 'granted') {
      return;
    }
    remindersAskedPreference.set(true);
    if ((await requestReminderPermission()) !== 'granted') {
      await showAlert({type: 'info', message: t('tasks.permissionOff')});
    }
  }, [showAlert, t]);
};
