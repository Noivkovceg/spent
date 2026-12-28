import React from 'react';
import {useTranslation} from 'react-i18next';
import {goBack} from '../../../../platform/navigationUtils';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';

/** Everything there is to do, by day. */
export const TasksScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <PrimaryView colors={colors}>
      <AppBar variant="pushed" title={t('tasks.title')} onBack={goBack} />
    </PrimaryView>
  );
};
