import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle, type SharedValue} from 'react-native-reanimated';
import {PrimaryText} from '../../../ui/atoms/PrimaryText';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useTheme} from '../../../ui/context/ThemeContext';
import {RADIUS} from '../../../ui/globalStyles';
import {TYPE} from '../../../ui/typeScale';
import {blockTints} from '../timelineLook';

interface BlockBandProps {
  /** Handed back to `onPress`. */
  id: string;
  title: string;
  /** "9 h": how long the whole block is. */
  length: string;
  spoken: string;
  color: string;
  top: number;
  height: number;
  left: number;
  width: number;
  /** How wide the strip with its name is. */
  lane: number;
  fromBefore: boolean;
  goesOn: boolean;
  scale: number;
  /** How far the page is scrolled: the name comes along while its block is in sight. */
  scrolled: SharedValue<number>;
  onPress: (id: string) => void;
}

const PAD = 8;
/** A strip shorter than this has no name on it, only for a screen reader. */
const NAMED_FROM = 34;
/** With its length after the name. */
const LENGTH_FROM = 150;
/** A name with its length is cut past this. */
const LONGEST = 220;

/**
 * A time block: its colour behind everything that happened in it, and a strip down its side with its
 * name, which is what gets tapped. It is a background, never a card: its time is not anybody's task.
 */
export const BlockBand: React.FC<BlockBandProps> = React.memo(
  ({
    id,
    title,
    length,
    spoken,
    color,
    top,
    height,
    left,
    width,
    lane,
    fromBefore,
    goesOn,
    scale,
    scrolled,
    onPress,
  }) => {
    const colors = useThemeColors();
    const {isDark} = useTheme();
    const {wash, strip} = blockTints(color, isDark);
    const small = height < 100 * scale || lane < 20;
    const line = (small ? TYPE.micro : TYPE.meta).lineHeight * scale;
    /** How long the line of its name may be. */
    const run = Math.min(height - 2 * PAD, LONGEST * scale);
    const [name, setName] = useState(run);
    // The name stays inside its strip, and at the top of the page while the strip runs under it.
    const furthest = Math.max(0, height - name - 2 * PAD);
    const follow = useAnimatedStyle(() => ({
      transform: [{translateY: Math.min(Math.max(scrolled.value - top, 0), furthest)}],
    }));
    return (
      <View
        pointerEvents="box-none"
        style={[
          styles.band,
          {top: top + 1, left, width, height: Math.max(0, height - 2), backgroundColor: wash},
          fromBefore && styles.flatTop,
          goesOn && styles.flatFoot,
        ]}>
        <Pressable
          onPress={() => onPress(id)}
          accessibilityRole="button"
          accessibilityLabel={spoken}
          testID={`block-${id}`}
          // As wide as a finger, over the hours' column, where nothing else can be tapped.
          hitSlop={{left: 48 - lane}}
          style={({pressed}) => [
            styles.strip,
            {width: lane, backgroundColor: strip},
            fromBefore && styles.flatTop,
            goesOn && styles.flatFoot,
            pressed && styles.pressed,
          ]}>
          {height >= NAMED_FROM ? (
            <Animated.View style={[styles.follow, {width: lane, height: run}, follow]}>
              {/* Turned to read downwards: a line as long as the strip gives it, laid on its side. */}
              <View style={[styles.turned, {width: run, height: line, left: (lane - run) / 2, top: (run - line) / 2}]}>
                <View style={styles.words} onLayout={event => setName(event.nativeEvent.layout.width)}>
                  <PrimaryText
                    token={small ? 'micro' : 'meta'}
                    weight="semibold"
                    numberOfLines={1}
                    maxFontSizeMultiplier={scale}>
                    {title}
                  </PrimaryText>
                  {height >= LENGTH_FROM * scale && !small ? (
                    <PrimaryText
                      token="meta"
                      color={colors.secondaryText}
                      numberOfLines={1}
                      maxFontSizeMultiplier={scale}>
                      {length}
                    </PrimaryText>
                  ) : null}
                </View>
              </View>
            </Animated.View>
          ) : null}
        </Pressable>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  band: {position: 'absolute', borderRadius: RADIUS.sm},
  strip: {position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: RADIUS.sm, overflow: 'hidden'},
  follow: {position: 'absolute', top: PAD, left: 0},
  turned: {position: 'absolute', flexDirection: 'row', transform: [{rotate: '90deg'}]},
  words: {flexDirection: 'row', gap: 6, flexShrink: 1},
  flatTop: {borderTopLeftRadius: 0, borderTopRightRadius: 0},
  flatFoot: {borderBottomLeftRadius: 0, borderBottomRightRadius: 0},
  pressed: {opacity: 0.6},
});
