import React from 'react';
import {useTranslation} from 'react-i18next';
import {goBack} from '../../../../platform/navigationUtils';
import {PrimaryView} from '../../../../ui/atoms/PrimaryView';
import {AppBar} from '../../../../ui/molecules/AppBar';
import {useThemeColors} from '../../../../ui/hooks/useThemeColors';

/** A month looked back on, and what to change in the next one. */
export const MonthReviewScreen = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  return (
    <PrimaryView colors={colors}>
      <AppBar variant="pushed" title={t('review.title')} onBack={goBack} />
    </PrimaryView>
  );
};
