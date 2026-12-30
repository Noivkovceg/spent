import React, {useState} from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type ScrollViewProps,
  type ScrollViewInstance,
} from 'react-native';
import {GestureDetector} from 'react-native-gesture-handler';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useListEndSpace} from '../../../ui/context/BottomBarContext';
import {useNow} from '../../../ui/hooks/useNow';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {RADIUS, SPACE} from '../../../ui/globalStyles';
import type {CalendarRows} from '../../../domain/calendarDay';
import {lastDayOf, periodHas, type Period} from '../../../domain/period';
import {phoneTime, type ScreenDay} from '../../../domain/screenTime';
import {MINUTE_MS} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {weekZoomPreference} from '../../../platform/calendarZoomPreference';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {useCalendarDays} from '../hooks/useCalendarDays';
import {useDaySpoken} from '../hooks/useDaySpoken';
import {useHourZoom} from '../hooks/useHourZoom';
import {WEEK_ZOOM, anyHourLabel} from '../timelineLook';
import {BlocksReport} from './BlocksReport';
import {DayColumn} from './DayColumn';
import {DayMoney} from './DayMoney';
import {DiaryMark} from './DiaryMark';
import {SetUpWeek} from './SetUpWeek';
import {SpanHead} from './SpanHead';

interface WeekViewProps {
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

/** What stands over and under the hours on the page. */
const AROUND = 346;
const LEAST_HOUR = 18;
const MOST_HOUR = 26;
/** Room for "12 AM", the widest hour. */
const HOURS = 46;
const GAP = 3;
/** Every third hour has its name, and every one where they are this tall. */
const SPARSE = 3;
const EACH_FROM = 34;
/** The days' names over the hours. */
const NAMES = 66;

/** Seven days side by side, a whole day tall each: where the time of the week went, by colour. A tap opens a day; two fingers draw the hours out. */
export const WeekView: React.FC<WeekViewProps> = ({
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
  const window = useWindowDimensions();
  const week = useCalendarDays(rows, period, today);
  const now = useNow(periodHas(period, today) ? MINUTE_MS : null);
  // The whole day fits the page where it can, so a week is seen at one look.
  const usual = Math.min(Math.max((window.height - AROUND) / 24, LEAST_HOUR), MOST_HOUR);
  const [top, setTop] = useState(0);
  const zoom = useHourZoom({
    preference: weekZoomPreference,
    range: WEEK_ZOOM,
    usual,
    above: top + NAMES,
    onScroll,
  });
  const {hour} = zoom;
  const every = hour >= EACH_FROM ? 1 : SPARSE;
  const height = 24 * hour;
  const width = (window.width - SPACE.sm - HOURS - SPACE.sm) / 7 - GAP;
  return (
    <GestureDetector gesture={zoom.gesture}>
      <ScrollView
        ref={scroller}
        testID="week-view"
        showsVerticalScrollIndicator={false}
        contentOffset={zoom.offset ?? undefined}
        scrollEnabled={!zoom.pinching}
        onScroll={zoom.onScroll}
        scrollEventThrottle={scrollEventThrottle}
        contentContainerStyle={{paddingBottom: listEnd}}>
        <SpanHead
          title={t('time.fromTo', {
            from: formatDisplayDate(period.start, 'dayMonth'),
            to: formatDisplayDate(lastDayOf(period), 'dayMonth'),
          })}
          ms={week?.timedMs ?? 0}
          spent={week?.spent ?? 0}
          phoneMs={phoneTime(phone)}>
          {appsToggle}
        </SpanHead>
        {rows !== null && rows.rules.length === 0 ? <SetUpWeek /> : null}
        <View style={styles.week} onLayout={event => setTop(event.nativeEvent.layout.y)}>
          <View style={styles.hours} importantForAccessibility="no-hide-descendants">
            <View style={styles.head} />
            <View style={{height}}>
              {Array.from({length: 24 / every}, (_, i) => i * every).map(at => (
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
                    <PrimaryText
                      token="micro"
                      color={colors.secondaryText}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.2}>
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
                <View style={[styles.day, {height, borderColor: colors.divider}]}>
                  {Array.from({length: 24 / every - 1}, (_, i) => (i + 1) * every).map(at => (
                    <View key={at} style={[styles.line, {top: at * hour, backgroundColor: colors.divider}]} />
                  ))}
                  <DayColumn
                    picture={picture}
                    phone={phone.get(picture.day) ?? null}
                    height={height}
                    width={width}
                    now={current ? now : null}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.report}>
          <BlocksReport period={period} />
        </View>
      </ScrollView>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  week: {flexDirection: 'row', gap: GAP, marginLeft: SPACE.sm, marginRight: SPACE.sm},
  hours: {width: HOURS - GAP},
  hour: {position: 'absolute', right: 3},
  head: {height: NAMES, alignItems: 'center', gap: 2},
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
  day: {borderLeftWidth: StyleSheet.hairlineWidth},
  line: {position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth},
  report: {marginHorizontal: SPACE.lg},
  pressed: {opacity: 0.6},
});
