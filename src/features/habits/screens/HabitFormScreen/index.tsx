import React from 'react';
import {useTranslation} from 'react-i18next';
import {goBack} from '../../../../platform/navigationUtils';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';

/** A habit to add or change. */
export const HabitFormScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <PrimaryView colors={colors}>
      <AppBar variant="pushed" title={t('habits.add')} onBack={goBack} />
    </PrimaryView>
  );
};
