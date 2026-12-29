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
const LINE = 1.5;

/** Where now is on the line, in points; null on another day. A minute passing redraws only what asks. */
const useNowOn = (scale: TimeScale): {now: number; top: number} | null => {
  const now = useNow(MINUTE_MS / 2);
  return now < scale.window.start || now >= scale.window.end ? null : {now, top: topOf(now, scale)};
};

/** "11:49" of "11:49 AM": the hours beside it say which half of the day, and the gutter has no room for it. */
const clockAlone = (time: string): string => time.replace(/^[^\p{Nd}]+|[^\p{Nd}]+$/gu, '');

/** Now, across the day: over the blocks and under the cards, whose words it would run through. */
export const NowLine: React.FC<{scale: TimeScale}> = ({scale}) => {
  const colors = useThemeColors();
  const at = useNowOn(scale);
  return at ? (
    <View
      pointerEvents="none"
      testID="now-line"
      style={[styles.line, {top: at.top - LINE / 2, backgroundColor: colors.accent}]}
    />
  ) : null;
};

/** Its time, in the gutter with the hours. */
export const NowTime: React.FC<{scale: TimeScale}> = ({scale}) => {
  const colors = useThemeColors();
  const at = useNowOn(scale);
  return at ? (
    <View
      pointerEvents="none"
      testID="now-time"
      style={[styles.pill, {top: at.top - PILL / 2, backgroundColor: colors.accent}]}>
      <PrimaryText
        token="micro"
        weight="semibold"
        variant="number"
        color={colors.onAccent}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}>
        {clockAlone(formatDisplayDate(new Date(at.now), 'time'))}
      </PrimaryText>
    </View>
  ) : null;
};

const styles = StyleSheet.create({
  line: {position: 'absolute', left: GUTTER - 2, right: 0, height: LINE},
  pill: {
    position: 'absolute',
    left: 4,
    minWidth: GUTTER - 6,
    height: PILL,
    paddingHorizontal: 4,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
