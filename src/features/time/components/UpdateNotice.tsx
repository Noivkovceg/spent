import React from 'react';
import {useTranslation} from 'react-i18next';
import {Pill} from '../../../ui/atoms/Pill';
import {useUpdateNotice} from '../../../ui/hooks/useUpdates';
import {NoticeCard} from '../../../ui/molecules/NoticeCard';

/** On Today, when GitHub has a newer Spent: said once for each version. */
export const UpdateNotice: React.FC<{onOpen: () => void}> = ({onOpen}) => {
  const {t} = useTranslation();
  const {version, replaces, notNow} = useUpdateNotice();
  if (version === null) {
    return null;
  }
  return (
    <NoticeCard
      testID="update-notice"
      icon="refresh-cw"
      title={t('updates.found', {version})}
      body={t(replaces ? 'updates.foundBody' : 'updates.foundByHand')}>
      <Pill tone="quiet" icon="download" label={t('updates.see')} onPress={onOpen} />
      <Pill tone="quiet" label={t('updates.notNow')} onPress={notNow} />
    </NoticeCard>
  );
};
