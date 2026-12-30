import React, {useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {DayBars} from '../../../ui/molecules/DayBars';
import {SectionHeader} from '../../../ui/molecules/SectionHeader';
import {SegmentedControl} from '../../../ui/molecules/SegmentedControl';
import {SPACE, gs} from '../../../ui/globalStyles';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {HabitDays} from '../../../domain/habitDays';
import {habitHistory, type HistoryUnit} from '../../../domain/habitHistory';
import type {HabitData} from '../../../domain/habits';
import {lastDayOf, type Period} from '../../../domain/period';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate, formatMonthLabel} from '../../../platform/dateFormat';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {useHabitWords} from '../hooks/useHabitWords';

interface HistoryChartProps {
  habit: Pick<HabitData, 'kind' | 'unit'>;
  days: HabitDays;
  today: IsoDay;
}

/** Under a bar: the week's first day, the month, the three months' first, the year. */
const shortName = (unit: HistoryUnit, {start}: Period): string =>
  unit === 'week'
    ? formatDisplayDate(start, 'dayMonth')
    : unit === 'year'
      ? start.slice(0, 4)
      : formatDisplayDate(start, 'monthShort');

const longName = (unit: HistoryUnit, period: Period): string =>
  unit === 'month'
    ? formatMonthLabel(period)
    : unit === 'year'
      ? period.start.slice(0, 4)
      : [formatDisplayDate(period.start, 'dayMonth'), formatDisplayDate(lastDayOf(period), 'dayMonth')].join(' – ');

/** How much was done per week, month, three months or year, each beside the one before it. */
export const HistoryChart: React.FC<HistoryChartProps> = ({habit, days, today}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {amount} = useHabitWords();
  const weekStart = usePreference(weekStartPreference);
  const monthStartDay = useMonthStartDay();
  const [unit, setUnit] = useState<HistoryUnit>('week');
  const [picked, setPicked] = useState<string | null>(null);
  const isNumber = habit.kind === 'number';
  const bars = useMemo(
    () => habitHistory(days, isNumber, unit, today, {weekOffset: weekStartOffset(weekStart), monthStartDay}),
    [days, isNumber, unit, today, weekStart, monthStartDay],
  );
  const say = (figure: number) => (isNumber ? amount(figure, habit.unit) : t('habits.timesCount', {count: figure}));
  const bar = bars.find(({period}) => period.start === picked) ?? bars[bars.length - 1];
  if (!bar) {
    return null;
  }
  const running = bar === bars[bars.length - 1];
  const before = (figure: string): string => {
    switch (unit) {
      case 'week':
        return running ? t('habits.weekBeforeByNow', {figure}) : t('habits.weekBefore', {figure});
      case 'month':
        return running ? t('habits.monthBeforeByNow', {figure}) : t('habits.monthBefore', {figure});
      case 'quarter':
        return running ? t('habits.quarterBeforeByNow', {figure}) : t('habits.quarterBefore', {figure});
      default:
        return running ? t('habits.yearBeforeByNow', {figure}) : t('habits.yearBefore', {figure});
    }
  };
  return (
    <View testID="history-chart">
      <SectionHeader
        title={t('habits.historyHeading')}
        trailing={t('habits.figureOn', {figure: say(bar.figure), day: longName(unit, bar.period)})}
      />
      <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
        <DayBars
          key={unit}
          bars={bars.map(({period, figure}) => ({
            key: period.start,
            label: shortName(unit, period),
            spoken: t('habits.figureOn', {figure: say(figure), day: longName(unit, period)}),
            value: figure,
          }))}
          selectedKey={bar.period.start}
          onSelect={setPicked}
        />
        <PrimaryText token="meta" color={colors.secondaryText} accessibilityLiveRegion="polite">
          {bar.before === null ? t('habits.nothingBefore') : before(say(bar.before))}
        </PrimaryText>
        <SegmentedControl<HistoryUnit>
          options={[
            {key: 'week', label: t('habits.byWeek')},
            {key: 'month', label: t('habits.byMonth')},
            {key: 'quarter', label: t('habits.byQuarter'), spoken: t('habits.byQuarterSpoken')},
            {key: 'year', label: t('habits.byYear')},
          ]}
          value={unit}
          onChange={next => {
            setUnit(next);
            setPicked(null);
          }}
          semantics="tabs"
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({card: {padding: SPACE.lg, gap: SPACE.md}});
