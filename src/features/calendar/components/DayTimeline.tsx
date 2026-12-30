import React, {useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type ScrollViewProps,
} from 'react-native';
import Animated, {useAnimatedRef, useScrollOffset, useSharedValue} from 'react-native-reanimated';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useListEndSpace} from '../../../ui/context/BottomBarContext';
import {useNow} from '../../../ui/hooks/useNow';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {SPACE} from '../../../ui/globalStyles';
import type {CalendarDay} from '../../../domain/calendarDay';
import {cardNear, heightOf, hourMarks, momentAt, openingMoment, topOf, type TimeScale} from '../../../domain/dayLayout';
import {MINUTE_MS} from '../../../domain/time';
import {formatDisplayDate} from '../../../platform/dateFormat';
import type {TappedSide} from '../hooks/useAddMenu';
import {useDayLayout, useTimeScale} from '../hooks/useDayLayout';
import {AIR, EDGE, GUTTER, LANE, LANE_NARROW, hourLabel, timelineScale} from '../timelineLook';
import {NowTime} from './NowLine';
import {TimelineTrack, type TrackActions} from './TimelineTrack';

interface DayTimelineProps extends TrackActions {
  picture: CalendarDay;
  /** The plan and what happened side by side. */
  compare: boolean;
  /** An empty place was tapped: the quarter of an hour there. */
  onEmpty: (moment: number, side: TappedSide) => void;
  /** The place just tapped, marked while its choices are open. */
  picked: number | null;
  /** Drawn on the line at `at`, above everything: the idea for a free stretch. */
  idea?: {at: number; until: number; node: ReactNode} | null;
  /** Another number each time the page is asked back to where it opened. */
  toNow: number;
  onScroll: ScrollViewProps['onScroll'];
  scrollEventThrottle: number;
}

/** Above midnight, so its label is not cut. */
const HEAD = 10;
const COLUMN_GAP = 8;

/** One hour: its name in the gutter, left out while the now line's own time stands there, and its line. */
const Hour: React.FC<{at: number; top: number; named: boolean}> = React.memo(({at, top, named}) => {
  const colors = useThemeColors();
  return (
    <View style={[styles.hour, {top: top - HOUR_ROW / 2}]}>
      <PrimaryText
        token="micro"
        variant="number"
        color={colors.secondaryText}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
        style={styles.hourLabel}>
        {named ? hourLabel(new Date(at)) : ''}
      </PrimaryText>
      <View style={[styles.hourLine, {backgroundColor: colors.divider}]} />
    </View>
  );
});

const HourLines: React.FC<{scale: TimeScale}> = React.memo(({scale}) => {
  const now = topOf(useNow(MINUTE_MS / 2), scale);
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {hourMarks(scale.window).map(at => {
        const top = topOf(at, scale);
        return <Hour key={at} at={at} top={top} named={Math.abs(top - now) > HOUR_ROW + 2} />;
      })}
    </View>
  );
});

/**
 * A day from midnight to midnight: the hours, the time blocks behind, and on them what was done and
 * what is planned. It opens at now, or at the first thing of the day.
 */
export const DayTimeline: React.FC<DayTimelineProps> = ({
  picture,
  compare,
  onEmpty,
  picked,
  idea,
  toNow,
  onScroll,
  scrollEventThrottle,
  onOpenThing,
  onOpenBlock,
  onOpenMoney,
}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const listEnd = useListEndSpace();
  const {width: windowWidth, fontScale} = useWindowDimensions();
  const [measured, setMeasured] = useState<number | null>(null);
  const width = (measured ?? windowWidth) - EDGE;
  const {scale, least} = useTimeScale(picture.day);
  const {plan, real} = useDayLayout(picture, compare, scale, least);
  const words = timelineScale(fontScale);

  // Worked out once, for the day it is opened on: a change of the day's entries does not move the page.
  const openingNow = () =>
    topOf(openingMoment(picture.day, Date.now(), [...picture.done, ...picture.plans], picture.blocks), scale);
  const [opening] = useState(openingNow);
  const page = useAnimatedRef<Animated.ScrollView>();
  const scrolled = useScrollOffset(page, useSharedValue(opening));
  const placed = useRef(false);
  const settle = useCallback(() => {
    // Again once the content is there: a page not laid out yet cannot be scrolled.
    if (!placed.current) {
      placed.current = true;
      page.current?.scrollTo({y: opening, animated: false});
    }
  }, [page, opening]);

  const asked = useRef(toNow);
  useEffect(() => {
    if (asked.current !== toNow) {
      asked.current = toNow;
      page.current?.scrollTo({y: openingNow(), animated: true});
    }
  });

  const columns = plan ? (width - GUTTER - COLUMN_GAP) / 2 : width - GUTTER;
  const realLeft = plan ? GUTTER + columns + COLUMN_GAP : GUTTER;
  const lane = plan ? LANE_NARROW : LANE;

  const tap = (event: GestureResponderEvent) => {
    const {locationX, locationY} = event.nativeEvent;
    const side: TappedSide = plan ? (locationX < realLeft ? 'plan' : 'real') : null;
    const track = side === 'plan' && plan ? plan : real;
    const strip = track.bands.length > 0 ? lane + AIR : 0;
    const from = (side === 'plan' ? GUTTER : realLeft) + strip;
    // A five-minute card is thinner than a finger: a tap just beside it is meant for it.
    const near = cardNear(track.cards, {y: locationY, x: (locationX - from) / (columns - strip - AIR)});
    if (near) {
      onOpenThing(near.about.key);
    } else {
      onEmpty(momentAt(locationY, scale), side);
    }
  };

  const actions = useMemo(() => ({onOpenThing, onOpenBlock, onOpenMoney}), [onOpenThing, onOpenBlock, onOpenMoney]);
  const strip = real.bands.length > 0 ? lane + AIR : 0;

  return (
    <Animated.ScrollView
      ref={page}
      testID="day-timeline"
      showsVerticalScrollIndicator={false}
      contentOffset={{x: 0, y: opening}}
      onContentSizeChange={settle}
      onScroll={onScroll}
      scrollEventThrottle={scrollEventThrottle}
      onLayout={event => setMeasured(event.nativeEvent.layout.width)}
      contentContainerStyle={{paddingTop: HEAD, paddingBottom: listEnd}}>
      <View style={[styles.line, {height: heightOf(scale)}]}>
        <HourLines scale={scale} />
        <Pressable
          onPress={tap}
          accessibilityRole="button"
          accessibilityLabel={t('schedule.addToDay')}
          // Where on the line it is tapped is the point of it: a screen reader has the page's add button.
          importantForAccessibility="no"
          testID="timeline-empty"
          style={StyleSheet.absoluteFill}
        />
        {plan ? (
          <TimelineTrack
            {...plan}
            {...actions}
            left={GUTTER}
            width={columns}
            lane={lane}
            scale={words}
            scrolled={scrolled}
            narrow
          />
        ) : null}
        <TimelineTrack
          {...real}
          {...actions}
          left={realLeft}
          width={columns}
          lane={lane}
          scale={words}
          scrolled={scrolled}
          narrow={plan !== null}
          nowOn={scale}
        />
        {idea ? (
          <View
            style={[
              styles.idea,
              {
                top: topOf(idea.at, scale) + 2,
                height: topOf(idea.until, scale) - topOf(idea.at, scale) - 4,
                left: realLeft + strip,
                right: AIR,
              },
            ]}>
            {idea.node}
          </View>
        ) : null}
        {picked === null ? null : (
          <View
            pointerEvents="none"
            testID="picked-place"
            style={[
              styles.picked,
              {
                top: topOf(picked, scale),
                height: scale.hour / 2,
                left: realLeft + strip,
                right: AIR,
                borderColor: colors.accent,
                backgroundColor: colors.accentSoft,
              },
            ]}>
            <PrimaryText token="meta" weight="semibold" color={colors.onAccentSoft} numberOfLines={1}>
              {formatDisplayDate(new Date(picked), 'time')}
            </PrimaryText>
          </View>
        )}
        <NowTime scale={scale} />
      </View>
    </Animated.ScrollView>
  );
};

const HOUR_ROW = 14;

const styles = StyleSheet.create({
  line: {marginRight: EDGE},
  hour: {position: 'absolute', left: 0, right: 0, height: HOUR_ROW, flexDirection: 'row', alignItems: 'center'},
  hourLabel: {width: GUTTER - 7, textAlign: 'right', marginRight: 7},
  hourLine: {flex: 1, height: StyleSheet.hairlineWidth},
  idea: {position: 'absolute'},
  picked: {
    position: 'absolute',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: SPACE.sm,
    justifyContent: 'center',
  },
});
