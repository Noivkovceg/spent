import React from 'react';
import {StyleSheet, TouchableOpacity, View} from 'react-native';
import {Amount} from '../../../ui/atoms/Amount';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {gs} from '../../../ui/globalStyles';
import {useLargeText} from '../../../ui/hooks/useLargeText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';

interface TrendFigureProps {
  label: string;
  /** The label and the value, for a screen reader. */
  spoken: string;
  value: string;
  onPress: () => void;
  color?: string;
  /** The colour it has in the chart. */
  swatch?: string;
  note?: string;
}

/** One figure of the picked column, above the chart of Trends: a tap opens what is behind it. */
export const TrendFigure: React.FC<TrendFigureProps> = ({label, spoken, value, onPress, color, swatch, note}) => {
  const colors = useThemeColors();
  const largeText = useLargeText();
  return (
    // TRD-026 (F78): at large text a third of the row split "Spent" into "Spe/nt"; each figure takes the row.
    <TouchableOpacity
      style={largeText ? styles.whole : styles.figure}
      accessible
      accessibilityRole="button"
      accessibilityLabel={spoken}
      activeOpacity={0.7}
      onPress={onPress}>
      <View style={[gs.rowCenter, gs.gap4]}>
        {swatch ? <View style={[styles.swatch, {backgroundColor: swatch}]} /> : null}
        <PrimaryText token="meta" color={colors.secondaryText}>
          {label}
        </PrimaryText>
      </View>
      <Amount token="barTitle" weight="semibold" color={color}>
        {value}
      </Amount>
      {note ? (
        <PrimaryText token="meta" color={colors.secondaryText}>
          {note}
        </PrimaryText>
      ) : null}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  // Three to a row on a phone; fewer to a row when the text is large and a figure needs the width.
  figure: {flexGrow: 1, flexBasis: 84},
  whole: {flexGrow: 1, flexBasis: '100%'},
  swatch: {width: 8, height: 8, borderRadius: 2},
});
