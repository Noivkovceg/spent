import React from 'react';
import {useTranslation} from 'react-i18next';
import {Pill} from '../../../ui/atoms/Pill';
import {NoticeCard} from '../../../ui/molecules/NoticeCard';
import {useBackupReminder} from '../hooks/useBackupReminder';

/** On Today, while there is no backup: that the records are only here. Two answers, and it is quiet again. */
export const BackupReminder: React.FC<{onTurnOn: () => void}> = ({onTurnOn}) => {
  const {t} = useTranslation();
  const {shown, notNow} = useBackupReminder();
  if (!shown) {
    return null;
  }
  return (
    <NoticeCard
      testID="backup-reminder"
      icon="smartphone"
      title={t('autoBackup.reminder')}
      body={t('autoBackup.reminderBody')}>
      <Pill tone="quiet" icon="shield-check" label={t('autoBackup.turnOn')} onPress={onTurnOn} />
      <Pill tone="quiet" label={t('autoBackup.notNow')} onPress={notNow} />
    </NoticeCard>
  );
};
