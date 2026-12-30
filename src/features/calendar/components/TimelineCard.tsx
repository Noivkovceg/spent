import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Icon} from '../../../ui/atoms/Icons';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTheme} from '../../../ui/context/ThemeContext';
import {RADIUS} from '../../../ui/globalStyles';
import {TYPE} from '../../../ui/typeScale';
import {cardTint} from '../timelineLook';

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
const NARROW = 140;
const WIDE = 190;
/** Here an ellipsis would take the room of two more letters. */
const TIGHT = 90;
/** A glyph beside the name needs a card this wide. */
const ROOMY = 150;

/**
 * Something done, or planned, where it stands on the day's time line. All have one shape: a flat tint of
 * the category's colour with a bar of it for what was done, an outline for what is only planned.
 */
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
    fromBefore,
    goesOn,
    scale,
    onPress,
  }) => {
    const colors = useThemeColors();
    const {isDark} = useTheme();
    const outlined = look === 'planned' || look === 'ticked';
    const quiet = colors.secondaryText;
    const nameLine = TYPE.meta.lineHeight * scale;
    const timeLine = TYPE.micro.lineHeight * scale;
    const twoLines = height >= nameLine + timeLine + 2;
    const nameLines = Math.max(1, Math.min(3, Math.floor((height - timeLine - 10) / nameLine)));
    const narrow = width < NARROW;

    return (
      <Pressable
        onPress={() => onPress(id)}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        testID={`card-${id}`}
        style={({pressed}) => [
          styles.card,
          {top, left, width, height, backgroundColor: outlined ? undefined : cardTint(color, isDark)},
          outlined && [styles.outline, {borderColor: color}],
          fromBefore && styles.flatTop,
          goesOn && styles.flatFoot,
          pressed && styles.pressed,
        ]}>
        {outlined ? null : <View style={[styles.bar, {backgroundColor: color}]} />}
        <View
          style={[
            styles.words,
            twoLines ? undefined : styles.line,
            twoLines && height >= nameLine + timeLine + 10 ? styles.air : styles.middle,
          ]}>
          <View style={styles.name}>
            {look === 'ticked' ? (
              <Icon name="check" size={13} color={quiet} />
            ) : icon && width >= ROOMY ? (
              <Icon dynamicName={icon} size={13} color={color} />
            ) : null}
            <PrimaryText
              token="meta"
              weight="semibold"
              color={look === 'ticked' ? quiet : colors.primaryText}
              numberOfLines={twoLines ? nameLines : 1}
              ellipsizeMode={width < TIGHT ? 'clip' : 'tail'}
              maxFontSizeMultiplier={scale}
              style={styles.shrink}>
              {title}
            </PrimaryText>
          </View>
          {twoLines || !narrow ? (
            <PrimaryText
              token="micro"
              variant="number"
              color={quiet}
              numberOfLines={1}
              maxFontSizeMultiplier={scale}
              style={twoLines ? styles.times : undefined}>
              {!twoLines || narrow ? length : width < WIDE ? times : `${times} · ${length}`}
            </PrimaryText>
          ) : null}
        </View>
      </Pressable>
    );
  },
);

const styles = StyleSheet.create({
  card: {position: 'absolute', borderRadius: RADIUS.sm, overflow: 'hidden'},
  outline: {borderWidth: 1.5, borderStyle: 'dashed'},
  bar: {position: 'absolute', left: 0, top: 0, bottom: 0, width: BAR},
  words: {flex: 1, paddingLeft: BAR + PAD, paddingRight: PAD},
  line: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6},
  middle: {justifyContent: 'center'},
  air: {justifyContent: 'flex-start', paddingTop: 5},
  name: {flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1},
  shrink: {flexShrink: 1},
  times: {marginTop: 1},
  flatTop: {borderTopLeftRadius: 0, borderTopRightRadius: 0},
  flatFoot: {borderBottomLeftRadius: 0, borderBottomRightRadius: 0},
  pressed: {opacity: 0.7},
});
