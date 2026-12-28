import React from 'react';
import {useTranslation} from 'react-i18next';
import {goBack} from '../../../../platform/navigationUtils';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';

/** One line of the weekly schedule, to add or change. */
export const BlockRuleScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <PrimaryView colors={colors}>
      <AppBar variant="pushed" title={t('schedule.blockRule')} onBack={goBack} />
    </PrimaryView>
  );
};
