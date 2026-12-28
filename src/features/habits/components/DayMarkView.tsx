import React, {useEffect, useRef} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {ReduceMotion, useAnimatedStyle, useSharedValue, withSpring} from 'react-native-reanimated';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {hexToRgba} from '../../../ui/colorUtils';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS} from '../../../ui/globalStyles';
import type {DayMark} from '../../../domain/habitDays';
import {formatNumber} from '../../../platform/numberFormat';

interface DayMarkViewProps {
  mark: DayMark;
  color: string;
  /** What a number habit had that day; undefined for a yes or no, and where nothing was said. */
  amount?: number;
  /** Over its limit, rather than not enough. */
  over?: boolean;
  size?: number;
}

const POP = {damping: 14, stiffness: 320, mass: 0.5, reduceMotion: ReduceMotion.System} as const;

/** As few characters as say it: it has to stand in a small round mark. */
const short = (amount: number): string =>
  formatNumber(amount, {maximumFractionDigits: amount < 10 ? 1 : 0, useGrouping: false});

/** One day of a habit, drawn: a filled round tick when done, a pale one in between, a ring while it is open. */
export const DayMarkView: React.FC<DayMarkViewProps> = ({mark, color, amount, over = false, size = 30}) => {
  const colors = useThemeColors();
  const scale = useSharedValue(1);
  const before = useRef(mark);
  useEffect(() => {
    // A fresh tick springs in; a list that opens does not.
    if (mark === 'done' && before.current !== 'done') {
      scale.value = 0.6;
      scale.value = withSpring(1, POP);
    }
    before.current = mark;
  }, [mark, scale]);
  const popped = useAnimatedStyle(() => ({transform: [{scale: scale.value}]}));

  const glyph = Math.round(size * 0.55);
  const said = amount !== undefined && (mark === 'done' || mark === 'short');
  const fill =
    mark === 'done'
      ? said
        ? hexToRgba(color, 0.24)
        : color
      : mark === 'between' || said
        ? hexToRgba(color, 0.16)
        : mark === 'skipped' || mark === 'missed'
          ? colors.controlFill
          : 'transparent';
  const edge = mark === 'done' ? color : mark === 'none' || (mark === 'short' && !said) ? colors.inputBorder : fill;
  return (
    <Animated.View
      style={[
        styles.mark,
        {minWidth: size, height: size, backgroundColor: fill, borderColor: said && over ? colors.attention : edge},
        popped,
      ]}>
      {said ? (
        <PrimaryText token="micro" weight="semibold" variant="number" maxFontSizeMultiplier={1.2} numberOfLines={1}>
          {short(amount)}
        </PrimaryText>
      ) : mark === 'done' ? (
        <Icon name="check" size={glyph} color={colors.sameWhite} strokeWidth={3} />
      ) : mark === 'between' ? (
        <Icon name="check" size={glyph} color={color} strokeWidth={2.5} />
      ) : mark === 'skipped' ? (
        <Icon name="skip-forward" size={glyph - 3} color={colors.secondaryText} />
      ) : mark === 'missed' ? (
        <Icon name="x" size={glyph} color={colors.secondaryText} strokeWidth={2.5} />
      ) : (
        <View />
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  mark: {
    borderWidth: 2,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
});
