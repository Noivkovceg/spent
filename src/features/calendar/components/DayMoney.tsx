import React from 'react';
import {StyleSheet} from 'react-native';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {formatShortNumber} from '../../../platform/numberFormat';

/**
 * What a day of the week or month cost, small. The line keeps its place on a day that cost nothing, so
 * the days stay level. The day's own words say the amount in full.
 */
export const DayMoney: React.FC<{spent: number; testID: string}> = ({spent, testID}) => {
  const colors = useThemeColors();
  return (
    <PrimaryText
      token="micro"
      variant="number"
      color={colors.secondaryText}
      numberOfLines={1}
      maxFontSizeMultiplier={1.1}
      testID={testID}
      style={styles.amount}>
      {Math.round(spent) === 0 ? '' : formatShortNumber(spent)}
    </PrimaryText>
  );
};

const styles = StyleSheet.create({
  amount: {height: 16, textAlign: 'center'},
});
