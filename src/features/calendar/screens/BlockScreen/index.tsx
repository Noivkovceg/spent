import React from 'react';
import {useTranslation} from 'react-i18next';
import {goBack} from '../../../../platform/navigationUtils';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';

/** What a block really was on one day. */
export const BlockScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <PrimaryView colors={colors}>
      <AppBar variant="pushed" title={t('schedule.block')} onBack={goBack} />
    </PrimaryView>
  );
};
