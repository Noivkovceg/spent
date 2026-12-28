import React from 'react';
import {StyleSheet, View} from 'react-native';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useNow} from '../../../ui/hooks/useNow';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS} from '../../../ui/globalStyles';
import {topOf, type TimeScale} from '../../../domain/dayLayout';
import {MINUTE_MS} from '../../../domain/time';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {GUTTER} from '../timelineLook';

const PILL = 18;

/** Where the day is now. It reads the clock itself, so a minute passing redraws this line and nothing else. */
export const NowLine: React.FC<{scale: TimeScale}> = ({scale}) => {
  const colors = useThemeColors();
  const now = useNow(MINUTE_MS / 2);
  if (now < scale.window.start || now >= scale.window.end) {
    return null;
  }
  return (
    <View pointerEvents="none" style={[styles.row, {top: topOf(now, scale) - PILL / 2}]} testID="now-line">
      <View style={[styles.pill, {backgroundColor: colors.accent}]}>
        <PrimaryText
          token="micro"
          weight="semibold"
          variant="number"
          color={colors.onAccent}
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}>
          {formatDisplayDate(new Date(now), 'time')}
        </PrimaryText>
      </View>
      <View style={[styles.line, {backgroundColor: colors.accent}]} />
    </View>
  );
};

const styles = StyleSheet.create({
  row: {position: 'absolute', left: 4, right: 0, height: PILL, flexDirection: 'row', alignItems: 'center'},
  pill: {
    minWidth: GUTTER - 6,
    height: PILL,
    paddingHorizontal: 4,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: {flex: 1, height: 1.5},
});
