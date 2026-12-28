import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, StyleSheet, View, type AccessibilityActionEvent} from 'react-native';
import Animated, {Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import Svg, {Circle, Line, Path} from 'react-native-svg';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {SegmentedControl} from '../../../ui/molecules/SegmentedControl';
import {SectionHeader} from '../../../ui/molecules/SectionHeader';
import {SPACE, gs} from '../../../ui/globalStyles';
import {hexToRgba} from '../../../ui/colorUtils';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {HabitDays} from '../../../domain/habitDays';
import {strengthLine} from '../../../domain/habitHistory';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {formatPercent} from '../../../platform/numberFormat';

interface StrengthChartProps {
  days: HabitDays;
  scores: readonly number[];
  color: string;
}

type Span = 'quarter' | 'year' | 'all';
const SPANS: Readonly<Record<Span, number | null>> = {quarter: 91, year: 365, all: null};
const POINTS = 60;
const HEIGHT = 140;
/** Room for the line's own thickness and the picked point, above and below. */
const PAD = 8;
const RISE_MS = 520;

/** The strength over time as a line; a tap, or a swipe with a screen reader, says it for one day. */
export const StrengthChart: React.FC<StrengthChartProps> = ({days, scores, color}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const [span, setSpan] = useState<Span>('quarter');
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const points = useMemo(() => strengthLine(days, scores, SPANS[span], POINTS), [days, scores, span]);
  const rise = useSharedValue(0);
  useEffect(() => {
    rise.value = 0;
    rise.value = withTiming(1, {
      duration: RISE_MS,
      easing: Easing.bezier(0.2, 0.9, 0.25, 1),
      reduceMotion: ReduceMotion.System,
    });
  }, [rise, span]);
  const risen = useAnimatedStyle(() => ({transform: [{scaleY: rise.value}]}));

  const last = points.length - 1;
  const at = Math.min(picked ?? last, last);
  const point = points[at];
  const x = (index: number) => PAD + (last === 0 ? 0 : (index / last) * (width - 2 * PAD));
  const y = (score: number) => PAD + (1 - score) * (HEIGHT - 2 * PAD);
  const line = points.map(({score}, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(score).toFixed(1)}`).join(' ');
  const area = `${line} L${x(last).toFixed(1)} ${HEIGHT} L${PAD} ${HEIGHT} Z`;

  const pickAt = (touch: number) => {
    if (width > 2 * PAD) {
      setPicked(Math.min(last, Math.max(0, Math.round(((touch - PAD) / (width - 2 * PAD)) * last))));
    }
  };
  const onAction = (event: AccessibilityActionEvent) => {
    const step = event.nativeEvent.actionName === 'increment' ? 1 : -1;
    setPicked(Math.min(last, Math.max(0, at + step)));
  };
  if (!point) {
    return null;
  }
  const day = formatDisplayDate(point.day, 'date');
  const percent = formatPercent(point.score * 100);
  return (
    <View testID="strength-chart">
      <SectionHeader title={t('habits.strengthHeading')} trailing={t('habits.figureOn', {figure: percent, day})} />
      <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
        <Pressable
          onPress={event => pickAt(event.nativeEvent.locationX)}
          onLayout={event => setWidth(event.nativeEvent.layout.width)}
          accessibilityRole="adjustable"
          accessibilityLabel={t('habits.strengthHeading')}
          accessibilityValue={{text: t('habits.figureOn', {figure: percent, day})}}
          accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
          onAccessibilityAction={onAction}
          testID="strength-line">
          <View pointerEvents="none" style={styles.plot}>
            {width > 0 ? (
              <Animated.View style={[styles.rising, risen]}>
                <Svg width={width} height={HEIGHT}>
                  {[0, 0.5, 1].map(share => (
                    <Line
                      key={share}
                      x1={PAD}
                      x2={width - PAD}
                      y1={y(share)}
                      y2={y(share)}
                      stroke={colors.divider}
                      strokeWidth={1}
                    />
                  ))}
                  <Path d={area} fill={hexToRgba(color, 0.14)} />
                  <Path
                    d={line}
                    stroke={color}
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <Circle
                    cx={x(at)}
                    cy={y(point.score)}
                    r={5}
                    fill={color}
                    stroke={colors.containerColor}
                    strokeWidth={2}
                  />
                </Svg>
              </Animated.View>
            ) : null}
          </View>
        </Pressable>
        <View style={styles.ends} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <PrimaryText token="micro" color={colors.secondaryText}>
            {formatDisplayDate(points[0]?.day, 'date')}
          </PrimaryText>
          <PrimaryText token="micro" color={colors.secondaryText}>
            {t('time.today')}
          </PrimaryText>
        </View>
        <SegmentedControl<Span>
          options={[
            {key: 'quarter', label: t('habits.threeMonths')},
            {key: 'year', label: t('habits.oneYear')},
            {key: 'all', label: t('habits.allTime')},
          ]}
          value={span}
          onChange={next => {
            setSpan(next);
            setPicked(null);
          }}
          semantics="tabs"
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {padding: SPACE.lg, gap: SPACE.sm},
  plot: {height: HEIGHT, overflow: 'hidden'},
  // The line stands up from its foot.
  rising: {transformOrigin: 'bottom'},
  ends: {flexDirection: 'row', justifyContent: 'space-between'},
});
