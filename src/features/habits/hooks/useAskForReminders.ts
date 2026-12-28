import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {remindersAskedPreference} from '../../../platform/proNotices';
import {rerunProducers} from '../../../pro/producers';
import {reminderPermission, requestReminderPermission} from '../../../pro/reminders';
import {useDialog} from '../../../ui/context/DialogContext';

/** Asks the phone to show reminders, once per install and only when there is one; a refusal is explained then. */
export const useAskForReminders = () => {
  const {t} = useTranslation();
  const {showAlert} = useDialog();
  return useCallback(async () => {
    if (remindersAskedPreference.get() || (await reminderPermission()) === 'granted') {
      return;
    }
    remindersAskedPreference.set(true);
    if ((await requestReminderPermission()) !== 'granted') {
      await showAlert({type: 'info', message: t('habits.permissionOff')});
    }
    await rerunProducers();
  }, [showAlert, t]);
};
