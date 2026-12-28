import React from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../atoms/PrimaryText';
import {CategoryQuickPick} from './CategoryQuickPick';
import {useThemeColors} from '../hooks/useThemeColors';
import type {CategoryData} from '../../domain/types';
import {gs} from '../globalStyles';

interface CategoryFieldProps {
  categories: readonly CategoryData[];
  selected: CategoryData | undefined;
  /** It came from the last time these words were used. */
  fromHistory: boolean;
  onSelect: (category: CategoryData) => void;
}

/** The category chips under their heading; optional here, so nothing is said when none is picked. */
export const CategoryField: React.FC<CategoryFieldProps> = ({categories, selected, fromHistory, onSelect}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  if (categories.length === 0) {
    return null;
  }
  return (
    <>
      <View style={[gs.rowCenter, gs.gap6, gs.mb6, gs.mt15]}>
        <PrimaryText token="meta" color={colors.secondaryText}>
          {t('time.categoryLabel')}
        </PrimaryText>
        {fromHistory ? (
          <PrimaryText token="meta" color={colors.accent} accessibilityLiveRegion="polite">
            · {t('time.sameAsLastTime')}
          </PrimaryText>
        ) : null}
      </View>
      <CategoryQuickPick categories={categories} selected={selected} onSelect={onSelect} />
    </>
  );
};
