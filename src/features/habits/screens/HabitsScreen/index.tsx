import React from 'react';
import {useTranslation} from 'react-i18next';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';

/** The Habits tab. `suggestions`: when there is time for them, handed over by the review feature. */
export const HabitsScreen: React.FC<{suggestions?: React.ComponentType}> = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <PrimaryView colors={colors}>
      <AppBar variant="tab" title={t('habits.title')} />
    </PrimaryView>
  );
};
