import React, {useMemo} from 'react';
import {StyleSheet, View} from 'react-native';
import {Icon} from '../../../ui/atoms/Icons';
import {useTheme} from '../../../ui/context/ThemeContext';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import type {CalendarDay} from '../../../domain/calendarDay';
import {layOutBands, layOutCards, topOf, type TimeScale} from '../../../domain/dayLayout';
import {HOUR_MS, daySpan} from '../../../domain/time';
import {blockTints} from '../timelineLook';

/** The least anything is tall: it cannot be read at this size, only seen. */
const LEAST = 4;
/** A card this tall has room for its category's glyph. */
const GLYPH_FROM = 18;
const LANE = 3;

interface DayColumnProps {
  picture: CalendarDay;
  height: number;
  width: number;
  /** Set on the day it is: the line where the day is now. */
  now: number | null;
}

/** One day of the week view: the day's time line, narrow, with colours for words. Drawn only; the page taps it. */
export const DayColumn: React.FC<DayColumnProps> = React.memo(({picture, height, width, now}) => {
  const colors = useThemeColors();
  const {isDark} = useTheme();
  const categoryOf = useTimeCategories();
  // All seven are equally tall: the night the clocks change, that day's hours are a little closer or wider.
  const scale = useMemo((): TimeScale => {
    const window = daySpan(picture.day);
    return {window, hour: (height * HOUR_MS) / (window.end - window.start)};
  }, [picture.day, height]);
  const {bands, cards} = useMemo(
    () => ({
      bands: layOutBands(picture.blocks, scale),
      cards: layOutCards([...picture.done, ...picture.open], scale, LEAST),
    }),
    [picture, scale],
  );
  const room = width - LANE - 1;
  return (
    <>
      {bands.map(({about, top, height: tall}) => {
        const {wash, strip} = blockTints(about.color, isDark);
        return (
          <View key={about.key} style={[styles.band, {top, height: Math.max(1, tall - 1), backgroundColor: wash}]}>
            <View style={[styles.lane, {backgroundColor: strip}]} />
          </View>
        );
      })}
      {cards.map(({about, top, height: tall, left, level}) => {
        const subject = about.kind === 'entry' ? about.entry : about.task;
        const category = categoryOf(subject.categoryId);
        const color = category?.color ?? colors.secondaryText;
        const running = about.kind === 'entry' && about.entry.endAt === null;
        const planned = about.kind === 'task';
        return (
          <View
            key={about.key}
            style={[
              styles.card,
              {top, height: Math.max(LEAST, tall - 1), left: LANE + 1 + left * room},
              planned
                ? [styles.edged, {backgroundColor: colors.primaryBackground, borderColor: color}]
                : {backgroundColor: running ? colors.accent : color},
              // On another one: a hair of the page around it, or two of one colour would be one.
              level > 0 && !planned && [styles.edged, {borderColor: colors.primaryBackground}],
            ]}>
            {tall >= GLYPH_FROM && level === 0 && category?.icon ? (
              <Icon dynamicName={category.icon} size={12} color={planned ? color : colors.onInk} />
            ) : null}
          </View>
        );
      })}
      {now === null ? null : (
        <View testID="week-now" style={[styles.now, {top: topOf(now, scale) - 1, backgroundColor: colors.accent}]} />
      )}
    </>
  );
});

const styles = StyleSheet.create({
  band: {position: 'absolute', left: 0, right: 0, borderRadius: 4, overflow: 'hidden'},
  lane: {position: 'absolute', left: 0, top: 0, bottom: 0, width: LANE},
  card: {position: 'absolute', right: 1, borderRadius: 4, alignItems: 'center', paddingTop: 2, overflow: 'hidden'},
  edged: {borderWidth: 1},
  now: {position: 'absolute', left: 0, right: 0, height: 2, borderRadius: 1},
});
