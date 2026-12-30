import React, {useState} from 'react';
import {Pressable, StyleSheet, View, type AccessibilityActionEvent} from 'react-native';
import Svg, {Circle, Line, Path} from 'react-native-svg';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {navigate} from '../../../platform/navigationUtils';
import {OpenRow} from '../../../ui/molecules/OpenRow';
import {SectionHeader} from '../../../ui/molecules/SectionHeader';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {hexToRgba} from '../../../ui/colorUtils';
import {SPACE, gs} from '../../../ui/globalStyles';
import {shiftIsoDay} from '../../../domain/dates';
import type {MoneyReport} from '../../../domain/moneyReport';
import {daysIn, type Period} from '../../../domain/period';
import {formatDisplayDate} from '../../../platform/dateFormat';

interface PaceChartProps {
  pace: MoneyReport['pace'];
  period: Period;
  /** The two months' names, for the legend. */
  name: string;
  nameBefore: string;
  budget: number | null;
}

const HEIGHT = 150;
/** Room for the line's own thickness and the picked point. */
const PAD = 8;

/**
 * How the month's spending added up, day by day, over the month before and the budget. A tap, or a swipe
 * with a screen reader, says it for one day.
 */
export const PaceChart: React.FC<PaceChartProps> = ({pace, period, name, nameBefore, budget}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const formatAmount = useFormatAmount();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const last = pace.here.length - 1;
  const at = Math.min(picked ?? last, last);
  const here = pace.here[at];
  if (here === undefined) {
    return null;
  }
  const hasBefore = pace.before.some(value => value !== 0);
  // The month before may have had more days, or fewer.
  const before = hasBefore ? pace.before[Math.min(at, pace.before.length - 1)] : undefined;
  const lastPlace = Math.max(1, daysIn(period) - 1, hasBefore ? pace.before.length - 1 : 0);
  const most = Math.max(1, budget ?? 0, ...pace.here, ...(hasBefore ? pace.before : []));
  const x = (index: number): number => PAD + (index / lastPlace) * (width - 2 * PAD);
  const y = (value: number): number => PAD + (1 - Math.max(0, value) / most) * (HEIGHT - 2 * PAD);
  const lineOf = (values: readonly number[]): string =>
    values.map((value, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(value).toFixed(1)}`).join(' ');
  const line = lineOf(pace.here);

  const pickAt = (touch: number) => {
    if (width > 2 * PAD) {
      setPicked(Math.min(last, Math.max(0, Math.round(((touch - PAD) / (width - 2 * PAD)) * lastPlace))));
    }
  };
  const onAction = (event: AccessibilityActionEvent) => {
    const step = event.nativeEvent.actionName === 'increment' ? 1 : -1;
    setPicked(Math.min(last, Math.max(0, at + step)));
  };
  const day = formatDisplayDate(shiftIsoDay(period.start, at), 'dayMonth');
  const words = [
    t('moneyReport.paceAt', {day, amount: formatAmount(here)}),
    ...(before === undefined ? [] : [t('moneyReport.paceBefore', {amount: formatAmount(before)})]),
  ];
  const key = (label: string, color: string, dashed = false) => (
    <View style={styles.key}>
      <View style={[styles.sample, dashed ? [styles.dashed, {borderColor: color}] : {backgroundColor: color}]} />
      <PrimaryText token="micro" color={colors.secondaryText}>
        {label}
      </PrimaryText>
    </View>
  );
  return (
    <View testID="money-pace">
      <SectionHeader title={t('moneyReport.pace')} />
      <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
        <Pressable
          onPress={event => pickAt(event.nativeEvent.locationX)}
          onLayout={event => setWidth(event.nativeEvent.layout.width)}
          accessibilityRole="adjustable"
          accessibilityLabel={t('moneyReport.pace')}
          accessibilityValue={{text: words.join('. ')}}
          accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
          onAccessibilityAction={onAction}
          testID="pace-line">
          <View pointerEvents="none" style={styles.plot}>
            {width > 0 ? (
              <Svg width={width} height={HEIGHT}>
                <Line x1={PAD} x2={width - PAD} y1={y(0)} y2={y(0)} stroke={colors.divider} strokeWidth={1} />
                {budget === null ? null : (
                  <Line
                    x1={PAD}
                    x2={width - PAD}
                    y1={y(budget)}
                    y2={y(budget)}
                    stroke={colors.attention}
                    strokeWidth={1.5}
                    strokeDasharray="5 5"
                  />
                )}
                {hasBefore ? (
                  <Path
                    d={lineOf(pace.before)}
                    stroke={colors.secondaryText}
                    strokeWidth={1.5}
                    strokeLinejoin="round"
                    fill="none"
                  />
                ) : null}
                <Path
                  d={`${line} L${x(last).toFixed(1)} ${y(0)} L${x(0)} ${y(0)} Z`}
                  fill={hexToRgba(colors.accent, 0.12)}
                />
                <Path
                  d={line}
                  stroke={colors.accent}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  fill="none"
                />
                <Circle
                  cx={x(at)}
                  cy={y(here)}
                  r={5}
                  fill={colors.accent}
                  stroke={colors.containerColor}
                  strokeWidth={2}
                />
              </Svg>
            ) : null}
          </View>
        </Pressable>
        <View style={styles.keys}>
          {key(name, colors.accent)}
          {hasBefore ? key(nameBefore, colors.secondaryText) : null}
          {budget === null ? null : key(t('settings.budget'), colors.attention, true)}
        </View>
        <PrimaryText token="body" weight="medium" style={gs.mt10}>
          {words[0]}
        </PrimaryText>
        {picked === null ? null : (
          <OpenRow
            label={t('statDetail.paidOn', {day})}
            onPress={() => navigate('EverydayTransactionScreen', {isDate: shiftIsoDay(period.start, at)})}
            testID="open-day"
          />
        )}
        {words[1] === undefined ? null : (
          <PrimaryText token="meta" color={colors.secondaryText}>
            {words[1]}
          </PrimaryText>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {padding: SPACE.lg},
  plot: {height: HEIGHT},
  keys: {flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.lg, rowGap: 4, marginTop: 6},
  key: {flexDirection: 'row', alignItems: 'center', gap: 6},
  sample: {width: 16, height: 3, borderRadius: 2},
  dashed: {height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderRadius: 0},
});
