import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type ScrollViewProps,
  type ScrollViewInstance,
} from 'react-native';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useListEndSpace} from '../../../ui/context/BottomBarContext';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE} from '../../../ui/globalStyles';
import type {CalendarRows} from '../../../domain/calendarDay';
import {lastDayOf, type Period} from '../../../domain/period';
import {phoneTime, type ScreenDay} from '../../../domain/screenTime';
import {HOUR_MS} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {weekdayOf} from '../../../domain/weekdays';
import {formatDisplayDate, getWeekdayShortNames} from '../../../platform/dateFormat';
import {leadingBlanks, rotateWeekdays, weekStartPreference} from '../../../platform/weekStart';
import {useTranslation} from 'react-i18next';
import {useCalendarDays} from '../hooks/useCalendarDays';
import {openTasksOf, useDaySpoken} from '../hooks/useDaySpoken';
import {BlocksReport} from './BlocksReport';
import {DayMoney} from './DayMoney';
import {DiaryMark} from './DiaryMark';
import {DayBar} from './DayBar';
import {SpanHead} from './SpanHead';

interface MonthViewProps {
  period: Period;
  today: IsoDay;
  rows: CalendarRows | null;
  /** The phone's use by day; empty while it is hidden. */
  phone: ReadonlyMap<IsoDay, ScreenDay>;
  /** The button that shows or hides it. */
  appsToggle: React.ReactNode;
  onOpenDay: (day: IsoDay) => void;
  scroller: React.RefObject<ScrollViewInstance | null>;
  onScroll: ScrollViewProps['onScroll'];
  scrollEventThrottle: number;
}

const GAP = 4;
const LEAST_FULL_MS = 8 * HOUR_MS;

/** A month of small days: how long each one's time was and on what, what it cost, and marks where something is still to do and where something was written. */
export const MonthView: React.FC<MonthViewProps> = ({
  period,
  today,
  rows,
  phone,
  appsToggle,
  onOpenDay,
  scroller,
  onScroll,
  scrollEventThrottle,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const listEnd = useListEndSpace();
  const spokenOf = useDaySpoken();
  const weekStart = usePreference(weekStartPreference);
  const month = useCalendarDays(rows, period, today);
  const {width} = useWindowDimensions();
  const cell = Math.floor((width - 2 * SPACE.md - 6 * GAP) / 7);
  // The longest day fills its cell; a month hardly timed does not look like a full one.
  const fullMs = Math.max(
    LEAST_FULL_MS,
    ...(month?.days ?? []).map(({timedMs}) => timedMs),
    ...[...phone.values()].map(({ms}) => ms),
  );
  const blanks = leadingBlanks(weekdayOf(period.start), weekStart);
  return (
    <ScrollView
      ref={scroller}
      testID="month-view"
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={scrollEventThrottle}
      contentContainerStyle={{paddingBottom: listEnd}}>
      <SpanHead
        title={t('time.fromTo', {
          from: formatDisplayDate(period.start, 'dayMonth'),
          to: formatDisplayDate(lastDayOf(period), 'dayMonth'),
        })}
        ms={month?.timedMs ?? 0}
        spent={month?.spent ?? 0}
        phoneMs={phoneTime(phone)}>
        {appsToggle}
      </SpanHead>
      <View style={styles.grid} importantForAccessibility="no-hide-descendants">
        {rotateWeekdays(getWeekdayShortNames(), weekStart).map(name => (
          <PrimaryText
            key={name}
            token="micro"
            color={colors.secondaryText}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            style={[styles.weekday, {width: cell}]}>
            {name}
          </PrimaryText>
        ))}
      </View>
      <View style={styles.grid}>
        {blanks > 0 ? <View style={{width: blanks * cell + (blanks - 1) * GAP}} /> : null}
        {(month?.days ?? []).map(picture => {
          const current = picture.day === today;
          return (
            <Pressable
              key={picture.day}
              onPress={() => onOpenDay(picture.day)}
              accessibilityRole="button"
              accessibilityLabel={spokenOf(picture)}
              testID={`month-${picture.day}`}
              style={({pressed}) => [
                styles.day,
                {width: cell, borderColor: colors.divider},
                pressed && styles.pressed,
              ]}>
              <View style={styles.head}>
                <View style={[styles.date, current && {backgroundColor: colors.accent}]}>
                  <PrimaryText
                    token="micro"
                    weight="semibold"
                    variant="number"
                    color={current ? colors.onAccent : colors.primaryText}
                    maxFontSizeMultiplier={1.2}>
                    {String(Number(picture.day.slice(8)))}
                  </PrimaryText>
                </View>
                {openTasksOf(picture) > 0 ? (
                  <View testID={`due-${picture.day}`} style={[styles.due, {backgroundColor: colors.attention}]} />
                ) : null}
                <DiaryMark picture={picture} />
              </View>
              <DayBar picture={picture} phoneMs={phone.get(picture.day)?.ms ?? null} fullMs={fullMs} />
              <DayMoney spent={picture.spent} testID={`spent-${picture.day}`} />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.report}>
        <BlocksReport period={period} />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  grid: {flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: SPACE.xs, marginHorizontal: SPACE.md},
  weekday: {textAlign: 'center', marginBottom: SPACE.xs},
  head: {height: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3},
  date: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 3,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  due: {width: 5, height: 5, borderRadius: 3},
  day: {borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 3, paddingBottom: 4},
  report: {marginHorizontal: SPACE.lg},
  pressed: {opacity: 0.6},
});
