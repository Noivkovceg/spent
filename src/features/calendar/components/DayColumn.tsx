import React, {useMemo} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useTheme} from '../../../ui/context/ThemeContext';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';
import type {CalendarDay} from '../../../domain/calendarDay';
import {layOutBands, layOutCards, topOf, type TimeScale} from '../../../domain/dayLayout';
import type {ScreenDay} from '../../../domain/screenTime';
import {HOUR_MS, daySpan} from '../../../domain/time';
import {TYPE} from '../../../ui/typeScale';
import {blockTints, nameFit, smallTint} from '../timelineLook';
import {NameDown} from './NameDown';

/** The least anything is tall: at its usual size a week cannot be read, only seen. */
const LEAST = 4;
/** A card this tall has room for its category's glyph. */
const GLYPH_FROM = 18;
/** Zoomed in this far, the cards have their names instead. */
const NAMED_FROM = 40;
const MOST_LINES = 4;
const LANE = 3;
/** The thin line at the end: when the phone was in use. */
const USE = 3;

interface DayColumnProps {
  picture: CalendarDay;
  /** The phone's use that day; null while it is hidden or not known. */
  phone: ScreenDay | null;
  height: number;
  width: number;
  /** Set on the day it is: the line where the day is now. */
  now: number | null;
}

/** One day of the week view: the day's time line, narrow, with colours for words until it is zoomed in. Drawn only; the page taps it. */
export const DayColumn: React.FC<DayColumnProps> = React.memo(({picture, phone, height, width, now}) => {
  const {t} = useTranslation();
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
  const from = bands.length > 0 ? LANE + 1 : 1;
  const room = width - from - (phone ? USE + 2 : 1);
  return (
    <>
      {bands.map(({about, top, height: tall}) => (
        <View
          key={about.key}
          style={[
            styles.lane,
            {top, height: Math.max(1, tall - 1), backgroundColor: blockTints(about.color, isDark).strip},
          ]}
        />
      ))}
      {cards.map(({about, top, height: tall, left, width: share}) => {
        const subject = about.kind === 'entry' ? about.entry : about.task;
        const category = categoryOf(subject.categoryId);
        const color = category?.color ?? colors.secondaryText;
        const wide = Math.max(LEAST, share * room - (left + share < 0.999 ? 1 : 0));
        const name = subject.title || t('time.noName');
        return (
          <View
            key={about.key}
            style={[
              styles.card,
              {
                top,
                height: Math.max(LEAST, tall - 1),
                left: from + left * room,
                width: wide,
              },
              about.kind === 'task'
                ? [styles.outline, {borderColor: color}]
                : {backgroundColor: smallTint(color, isDark)},
            ]}>
            {scale.hour >= NAMED_FROM ? (
              nameFit(name, wide - 4, 1) === 'down' ? (
                <NameDown title={name} length={tall} width={wide} scale={1} />
              ) : tall >= TYPE.micro.lineHeight ? (
                <PrimaryText
                  token="micro"
                  weight="semibold"
                  numberOfLines={Math.min(MOST_LINES, Math.max(1, Math.floor((tall - 4) / TYPE.micro.lineHeight)))}
                  ellipsizeMode="clip"
                  maxFontSizeMultiplier={1}
                  style={styles.title}>
                  {name}
                </PrimaryText>
              ) : null
            ) : tall >= GLYPH_FROM && share > 0.6 && category?.icon ? (
              <Icon dynamicName={category.icon} size={12} color={colors.primaryText} />
            ) : null}
          </View>
        );
      })}
      {(phone?.spans ?? []).map(({start, end}) => {
        const top = topOf(start, scale);
        return (
          <View
            key={start}
            style={[
              styles.use,
              {top, height: Math.max(1, topOf(end, scale) - top), backgroundColor: colors.secondaryText},
            ]}
          />
        );
      })}
      {now === null ? null : (
        <View testID="week-now" style={[styles.now, {top: topOf(now, scale) - 1, backgroundColor: colors.accent}]} />
      )}
    </>
  );
});

const styles = StyleSheet.create({
  lane: {position: 'absolute', left: 0, width: LANE, borderRadius: 2},
  card: {position: 'absolute', borderRadius: 3, alignItems: 'center', paddingTop: 2, overflow: 'hidden'},
  title: {alignSelf: 'stretch', paddingHorizontal: 2},
  outline: {borderWidth: 1},
  use: {position: 'absolute', right: 0, width: USE, borderRadius: 1, opacity: 0.6},
  now: {position: 'absolute', left: 0, right: 0, height: 2, borderRadius: 1},
});
