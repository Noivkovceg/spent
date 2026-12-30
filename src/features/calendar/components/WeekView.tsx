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
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useListEndSpace} from '../../../ui/context/BottomBarContext';
import {useNow} from '../../../ui/hooks/useNow';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE} from '../../../ui/globalStyles';
import type {CalendarRows} from '../../../domain/calendarDay';
import {lastDayOf, periodHas, type Period} from '../../../domain/period';
import {MINUTE_MS} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {useCalendarDays} from '../hooks/useCalendarDays';
import {useDaySpoken} from '../hooks/useDaySpoken';
import {anyHourLabel} from '../timelineLook';
import {BlocksReport} from './BlocksReport';
import {DayColumn} from './DayColumn';
import {DayMoney} from './DayMoney';
import {DiaryMark} from './DiaryMark';
import {SpanHead} from './SpanHead';

interface WeekViewProps {
  period: Period;
  today: IsoDay;
  rows: CalendarRows | null;
  onOpenDay: (day: IsoDay) => void;
  scroller: React.RefObject<ScrollViewInstance | null>;
  onScroll: ScrollViewProps['onScroll'];
  scrollEventThrottle: number;
}

/** What stands over and under the hours on the page. */
const AROUND = 346;
const LEAST_HOUR = 18;
const MOST_HOUR = 26;
/** Room for "12 AM", the widest hour. */
const HOURS = 46;
const GAP = 3;
const EVERY = 3;

/** Seven days side by side, a whole day tall each: where the time of the week went, by colour. A tap opens a day. */
export const WeekView: React.FC<WeekViewProps> = ({
  period,
  today,
  rows,
  onOpenDay,
  scroller,
  onScroll,
  scrollEventThrottle,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const listEnd = useListEndSpace();
  const spokenOf = useDaySpoken();
  const window = useWindowDimensions();
  const week = useCalendarDays(rows, period, today);
  const now = useNow(periodHas(period, today) ? MINUTE_MS : null);
  // The whole day fits the page where it can, so a week is seen at one look.
  const hour = Math.min(Math.max((window.height - AROUND) / 24, LEAST_HOUR), MOST_HOUR);
  const height = 24 * hour;
  const width = (window.width - SPACE.sm - HOURS - SPACE.sm) / 7 - GAP;
  return (
    <ScrollView
      ref={scroller}
      testID="week-view"
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={scrollEventThrottle}
      contentContainerStyle={{paddingBottom: listEnd}}>
      <SpanHead
        title={t('time.fromTo', {
          from: formatDisplayDate(period.start, 'dayMonth'),
          to: formatDisplayDate(lastDayOf(period), 'dayMonth'),
        })}
        ms={week?.timedMs ?? 0}
        spent={week?.spent ?? 0}
        unplanned={rows !== null && rows.rules.length === 0}
      />
      <View style={styles.week}>
        <View style={styles.hours} importantForAccessibility="no-hide-descendants">
          <View style={styles.head} />
          <View style={{height}}>
            {Array.from({length: 24 / EVERY}, (_, i) => i * EVERY).map(at => (
              <PrimaryText
                key={at}
                token="micro"
                variant="number"
                color={colors.secondaryText}
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
                style={[styles.hour, {top: at * hour - 7}]}>
                {anyHourLabel(at)}
              </PrimaryText>
            ))}
          </View>
        </View>
        {(week?.days ?? []).map(picture => {
          const current = picture.day === today;
          return (
            <Pressable
              key={picture.day}
              onPress={() => onOpenDay(picture.day)}
              accessibilityRole="button"
              accessibilityLabel={spokenOf(picture)}
              testID={`week-${picture.day}`}
              style={({pressed}) => [styles.column, pressed && styles.pressed]}>
              <View style={styles.head}>
                <View style={styles.name}>
                  <PrimaryText token="micro" color={colors.secondaryText} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                    {formatDisplayDate(picture.day, 'weekdayShort')}
                  </PrimaryText>
                  <DiaryMark picture={picture} />
                </View>
                <View style={[styles.date, current && {backgroundColor: colors.accent}]}>
                  <PrimaryText
                    token="meta"
                    weight="semibold"
                    variant="number"
                    color={current ? colors.onAccent : colors.primaryText}
                    maxFontSizeMultiplier={1.2}>
                    {String(Number(picture.day.slice(8)))}
                  </PrimaryText>
                </View>
                <DayMoney spent={picture.spent} testID={`spent-${picture.day}`} />
              </View>
              <View style={[styles.day, {height, backgroundColor: colors.containerColor}]}>
                {Array.from({length: 24 / EVERY - 1}, (_, i) => (i + 1) * EVERY).map(at => (
                  <View key={at} style={[styles.line, {top: at * hour, backgroundColor: colors.divider}]} />
                ))}
                <DayColumn picture={picture} height={height} width={width} now={current ? now : null} />
              </View>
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
  week: {flexDirection: 'row', gap: GAP, marginLeft: SPACE.sm, marginRight: SPACE.sm},
  hours: {width: HOURS - GAP},
  hour: {position: 'absolute', right: 3},
  head: {height: 66, alignItems: 'center', gap: 2},
  name: {flexDirection: 'row', alignItems: 'center', gap: 2},
  date: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 4,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  column: {flex: 1},
  day: {borderRadius: 6, overflow: 'hidden'},
  line: {position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth},
  report: {marginHorizontal: SPACE.lg},
  pressed: {opacity: 0.6},
});
