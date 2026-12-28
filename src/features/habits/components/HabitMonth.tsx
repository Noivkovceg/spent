import React, {useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {IconButton} from '../../../ui/atoms/IconButton';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {MIN_TOUCH, SPACE, gs} from '../../../ui/globalStyles';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {markOn, type HabitDays} from '../../../domain/habitDays';
import type {HabitData, HabitEntryData} from '../../../domain/habits';
import {daysOf, periodFor, periodKeyOf, shiftPeriodKey} from '../../../domain/period';
import type {IsoDay} from '../../../domain/types';
import {weekdayOf} from '../../../domain/weekdays';
import {formatMonthLabel, getWeekdayShortNames} from '../../../platform/dateFormat';
import {leadingBlanks, rotateWeekdays, weekStartPreference} from '../../../platform/weekStart';
import {HabitDayButton, type HabitDayHandlers} from './HabitDayButton';

interface HabitMonthProps extends HabitDayHandlers {
  habit: HabitData;
  days: HabitDays | null;
  said: ReadonlyMap<IsoDay, HabitEntryData>;
  today: IsoDay;
}

const WEEK = 7;

/** A month of a habit's days, each to tap or hold, and the months before it. */
export const HabitMonth: React.FC<HabitMonthProps> = ({habit, days, said, today, onTap, onOpenDay}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const weekStart = usePreference(weekStartPreference);
  const monthStartDay = useMonthStartDay();
  const [back, setBack] = useState(0);
  const period = useMemo(
    () => periodFor(shiftPeriodKey(periodKeyOf(today, monthStartDay), -back), monthStartDay),
    [today, monthStartDay, back],
  );
  const weeks = useMemo(() => {
    const cells: Array<IsoDay | null> = [
      ...Array.from({length: leadingBlanks(weekdayOf(period.start), weekStart)}, () => null),
      ...daysOf(period),
    ];
    while (cells.length % WEEK !== 0) {
      cells.push(null);
    }
    return Array.from({length: cells.length / WEEK}, (_, i) => cells.slice(i * WEEK, (i + 1) * WEEK));
  }, [period, weekStart]);
  return (
    <View style={[gs.roundedCard, styles.card, {backgroundColor: colors.containerColor}]} testID="habit-month">
      <View style={styles.head}>
        <IconButton
          icon="chevron-left"
          onPress={() => setBack(current => current + 1)}
          accessibilityLabel={t('habits.earlierMonth')}
          testID="month-earlier"
        />
        <PrimaryText token="body" weight="semibold" accessibilityLiveRegion="polite" style={styles.name}>
          {formatMonthLabel(period)}
        </PrimaryText>
        <IconButton
          icon="chevron-right"
          onPress={() => setBack(current => Math.max(0, current - 1))}
          disabled={back === 0}
          color={back === 0 ? colors.onDisabled : undefined}
          accessibilityLabel={t('habits.laterMonth')}
          testID="month-later"
        />
      </View>
      <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {rotateWeekdays(getWeekdayShortNames(), weekStart).map(name => (
          <PrimaryText
            key={name}
            token="micro"
            color={colors.secondaryText}
            maxFontSizeMultiplier={1.3}
            numberOfLines={1}
            style={styles.weekday}>
            {name}
          </PrimaryText>
        ))}
      </View>
      {weeks.map((week, i) => (
        <View key={i} style={styles.week}>
          {week.map((day, column) =>
            day === null ? (
              <View key={column} style={gs.flex1} />
            ) : day > today ? (
              // A day still to come has nothing to say yet.
              <View key={column} style={styles.ahead}>
                <PrimaryText token="micro" color={colors.onDisabled} maxFontSizeMultiplier={1.3}>
                  {String(Number(day.slice(8)))}
                </PrimaryText>
              </View>
            ) : (
              <HabitDayButton
                key={column}
                habit={habit}
                day={day}
                mark={markOn(days, day)}
                entry={said.get(day)}
                width="auto"
                caption={String(Number(day.slice(8)))}
                strong={day === today}
                onTap={onTap}
                onOpenDay={onOpenDay}
              />
            ),
          )}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {padding: SPACE.sm, paddingBottom: SPACE.md},
  head: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  name: {flexShrink: 1, textAlign: 'center'},
  week: {flexDirection: 'row'},
  weekday: {flex: 1, textAlign: 'center'},
  // As high as a day to tap, so the weeks keep one rhythm.
  ahead: {flex: 1, alignItems: 'center', paddingTop: SPACE.xs, minHeight: MIN_TOUCH},
});
