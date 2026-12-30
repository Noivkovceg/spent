import React from 'react';
import {useTranslation} from 'react-i18next';
import {TogglePill} from '../atoms/TogglePill';

interface AppsToggleProps {
  /** What useAppUse says. */
  use: {possible: boolean; shown: boolean; toggle: () => void};
}

/** Shows or hides the apps in use, on Calendar and in Stats alike; not there on a phone that cannot tell. */
export const AppsToggle: React.FC<AppsToggleProps> = ({use}) => {
  const {t} = useTranslation();
  return use.possible ? (
    <TogglePill
      label={t('screenTime.apps')}
      spoken={t('screenTime.showApps')}
      icon="smartphone"
      on={use.shown}
      onPress={use.toggle}
      testID="apps-toggle"
    />
  ) : null;
};
