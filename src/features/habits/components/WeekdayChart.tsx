import React, {useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {DayBars} from '../../../ui/molecules/DayBars';
import {SectionHeader} from '../../../ui/molecules/SectionHeader';
import {SPACE, gs} from '../../../ui/globalStyles';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {HabitDays} from '../../../domain/habitDays';
import {habitWeekdays} from '../../../domain/habitHistory';
import type {HabitData} from '../../../domain/habits';
import {weekFrom} from '../../../domain/weekdays';
import {getWeekdayNames, getWeekdayShortNames} from '../../../platform/dateFormat';
import {formatPercent} from '../../../platform/numberFormat';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {useHabitWords} from '../hooks/useHabitWords';

interface WeekdayChartProps {
  habit: Pick<HabitData, 'kind' | 'unit'>;
  days: HabitDays;
}

/** Which weekdays go best: how often each was done, or how much an average one had. */
export const WeekdayChart: React.FC<WeekdayChartProps> = ({habit, days}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {amount} = useHabitWords();
  const first = weekStartOffset(usePreference(weekStartPreference));
  const [picked, setPicked] = useState<string | null>(null);
  const isNumber = habit.kind === 'number';
  const shares = useMemo(() => habitWeekdays(days, isNumber), [days, isNumber]);
  const names = getWeekdayNames();
  const short = getWeekdayShortNames();
  const say = (figure: number) =>
    isNumber ? t('habits.onAverage', {amount: amount(figure, habit.unit)}) : formatPercent(figure * 100);
  const best = shares.reduce((a, b) => (b.figure > a.figure ? b : a));
  const shown = shares.find(({weekday}) => String(weekday) === picked) ?? best;
  return (
    <View testID="weekday-chart">
      <SectionHeader
        title={t('habits.weekdaysHeading')}
        trailing={t('habits.figureOn', {figure: say(shown.figure), day: names[shown.weekday]})}
      />
      <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]}>
        <DayBars
          bars={weekFrom(first).map(weekday => {
            const figure = shares[weekday]?.figure ?? 0;
            return {
              key: String(weekday),
              label: short[weekday] ?? '',
              spoken: t('habits.figureOn', {figure: say(figure), day: names[weekday]}),
              // The chart measures against its longest bar, at least 1: a share is given in hundredths.
              value: isNumber ? figure : figure * 100,
            };
          })}
          selectedKey={String(shown.weekday)}
          onSelect={setPicked}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({card: {padding: SPACE.lg}});
