import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTheme} from '../../../ui/context/ThemeContext';
import {hexToRgba} from '../../../ui/colorUtils';
import {RADIUS} from '../../../ui/globalStyles';
import {TYPE} from '../../../ui/typeScale';

/** done: what was timed; running: still being timed; planned: a task for later; ticked: a task ticked off untimed. */
export type CardLook = 'done' | 'running' | 'planned' | 'ticked';

interface TimelineCardProps {
  /** Handed back to `onPress`. */
  id: string;
  look: CardLook;
  title: string;
  /** "10:00 – 10:30", left out where there is no room beside the name. */
  times: string;
  /** "30 min". */
  length: string;
  spoken: string;
  color: string;
  icon?: string;
  top: number;
  height: number;
  left: number;
  width: number;
  /** It lies on another card: a rim of the page's colour sets it off. */
  raised: boolean;
  /** Its room for words: from its own top, and from its left edge. */
  wordsTop: number;
  wordsHeight: number;
  wordsWidth: number;
  /** It goes on past midnight on that side. */
  fromBefore: boolean;
  goesOn: boolean;
  /** How much the words are enlarged. */
  scale: number;
  onPress: (id: string) => void;
}

const BAR = 4;
const PAD = 7;
/** Under its name a card this narrow says how long it was, a wider one from when to when, and past that both. */
const NARROW = 92;
const WIDE = 150;
/** A glyph beside the name needs a card this wide. */
const ROOMY = 170;
/** A card on another one is tinted with its own colour, or white would lie on white. */
const RAISED_TINT = 0.16;

/** Something done, or planned, where it stands on the day's time line. */
export const TimelineCard: React.FC<TimelineCardProps> = React.memo(
  ({
    id,
    look,
    title,
    times,
    length,
    spoken,
    color,
    icon,
    top,
    height,
    left,
    width,
    raised,
    wordsTop,
    wordsHeight,
    wordsWidth,
    fromBefore,
    goesOn,
    scale,
    onPress,
  }) => {
    const colors = useThemeColors();
    const {isDark} = useTheme();
    const running = look === 'running';
    const outlined = look === 'planned' || look === 'ticked';
    const rim = raised ? 2 : 0;
    const ink = running ? colors.onHero : colors.primaryText;
    const quiet = running ? colors.onHeroQuiet : colors.secondaryText;
    const surface = running
      ? colors.hero
      : outlined
        ? colors.primaryBackground
        : isDark
          ? colors.secondaryBackground
          : colors.containerColor;

    const nameLine = TYPE.meta.lineHeight * scale;
    const timeLine = TYPE.micro.lineHeight * scale;
    const twoLines = wordsHeight >= nameLine + timeLine + 2;
    const nameLines = Math.max(1, Math.min(3, Math.floor((wordsHeight - timeLine - 10) / nameLine)));
    // One line that is higher than the card stands in its middle: only its empty edges are cut.
    const room = Math.max(0, wordsHeight - 2 * rim);
    const box = twoLines ? room : Math.max(room, nameLine);
    const narrow = wordsWidth < NARROW;
    const glyph = look === 'ticked' ? 'check' : undefined;

    const words = (
      <>
        <View style={styles.name}>
          {glyph ? (
            <Icon name={glyph} size={13} color={quiet} />
          ) : icon && wordsWidth >= ROOMY ? (
            <Icon dynamicName={icon} size={13} color={running ? ink : color} />
          ) : null}
          <PrimaryText
            token="meta"
            weight="semibold"
            color={look === 'ticked' ? quiet : ink}
            numberOfLines={twoLines ? nameLines : 1}
            maxFontSizeMultiplier={scale}
            style={styles.shrink}>
            {title}
          </PrimaryText>
        </View>
        {twoLines ? (
          <PrimaryText
            token="micro"
            variant="number"
            color={quiet}
            numberOfLines={1}
            maxFontSizeMultiplier={scale}
            style={styles.times}>
            {narrow ? length : wordsWidth < WIDE ? times : `${times} · ${length}`}
          </PrimaryText>
        ) : narrow ? null : (
          <PrimaryText token="micro" variant="number" color={quiet} maxFontSizeMultiplier={scale}>
            {length}
          </PrimaryText>
        )}
      </>
    );

    return (
      <Pressable
        onPress={() => onPress(id)}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        testID={`card-${id}`}
        style={({pressed}) => [
          styles.card,
          {top, left, width, height, backgroundColor: raised ? colors.primaryBackground : undefined, padding: rim},
          fromBefore && styles.flatTop,
          goesOn && styles.flatFoot,
          pressed && styles.pressed,
        ]}>
        <View
          style={[
            styles.face,
            {backgroundColor: surface},
            outlined && [styles.outline, {borderColor: color}],
            fromBefore && styles.flatTop,
            goesOn && styles.flatFoot,
          ]}>
          {raised && !outlined && !running ? (
            <View style={[StyleSheet.absoluteFill, {backgroundColor: hexToRgba(color, RAISED_TINT)}]} />
          ) : null}
          {outlined || running ? null : <View style={[styles.bar, {backgroundColor: color}]} />}
          <View
            style={[
              twoLines ? styles.lines : styles.line,
              {
                top: Math.max(0, wordsTop - rim) - (box - room) / 2,
                height: box,
                width: Math.max(0, wordsWidth - 2 * rim),
              },
              outlined || running ? styles.wordsPlain : styles.words,
              twoLines && wordsHeight >= nameLine + timeLine + 10 && styles.air,
            ]}>
            {words}
          </View>
        </View>
      </Pressable>
    );
  },
);

const styles = StyleSheet.create({
  card: {position: 'absolute', borderRadius: RADIUS.sm + 2},
  face: {flex: 1, borderRadius: RADIUS.sm, overflow: 'hidden'},
  outline: {borderWidth: 1.5, borderStyle: 'dashed'},
  bar: {position: 'absolute', left: 0, top: 0, bottom: 0, width: BAR},
  words: {position: 'absolute', left: 0, paddingLeft: BAR + PAD, paddingRight: PAD},
  wordsPlain: {position: 'absolute', left: 0, paddingLeft: PAD, paddingRight: PAD + 2},
  line: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6},
  lines: {justifyContent: 'center'},
  air: {justifyContent: 'flex-start', paddingTop: 5},
  name: {flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1},
  shrink: {flexShrink: 1},
  times: {marginTop: 1},
  flatTop: {borderTopLeftRadius: 0, borderTopRightRadius: 0},
  flatFoot: {borderBottomLeftRadius: 0, borderBottomRightRadius: 0},
  pressed: {opacity: 0.7},
});
