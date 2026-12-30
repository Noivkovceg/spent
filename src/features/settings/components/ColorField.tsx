import React, {useCallback} from 'react';
import {StyleSheet, View, type AccessibilityActionEvent} from 'react-native';
import {GestureDetector} from 'react-native-gesture-handler';
import Svg, {Defs, LinearGradient, Rect, Stop} from 'react-native-svg';
import {useTranslation} from 'react-i18next';
import {hsvToHex, type Hsv} from '../../../domain/colorMath';
import {RADIUS, SPACE} from '../../../ui/globalStyles';
import {colorAt, placeOf, type ColorRange} from '../colorRange';
import {useColorDrag} from '../hooks/useColorDrag';

interface ColorFieldProps {
  hsv: Hsv;
  range: ColorRange;
  /** While the finger moves. */
  onDrag: (hsv: Hsv) => void;
  /** Where it was lifted. */
  onDrop: (hsv: Hsv) => void;
}

const ACTIONS = [{name: 'increment'}, {name: 'decrement'}];
/** One step of a screen reader's swipe. */
const SHADE_STEP = 0.1;
const HUE_STEP = 15;
const HUES = [0, 60, 120, 180, 240, 300, 360];

const up = (event: AccessibilityActionEvent): 1 | -1 => (event.nativeEvent.actionName === 'increment' ? 1 : -1);

/** The palette: strong to the right, dark below, in the hue of the strip under it. */
export const ColorField: React.FC<ColorFieldProps> = ({hsv, range, onDrag, onDrop}) => {
  const {t} = useTranslation();
  const {h} = hsv;
  const at = placeOf(hsv, range);
  const shade = useColorDrag(
    'color-square',
    useCallback(place => onDrag(colorAt(h, place, range)), [onDrag, h, range]),
    useCallback(place => onDrop(colorAt(h, place, range)), [onDrop, h, range]),
  );
  const hueAt = useCallback((x: number): Hsv => ({...hsv, h: Math.min(359.9, x * 360)}), [hsv]);
  const hue = useColorDrag(
    'color-hue',
    useCallback(place => onDrag(hueAt(place.x)), [onDrag, hueAt]),
    useCallback(place => onDrop(hueAt(place.x)), [onDrop, hueAt]),
  );
  return (
    <View>
      <GestureDetector gesture={shade.gesture}>
        <View
          onLayout={shade.onLayout}
          style={styles.square}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t('colors.shade')}
          accessibilityValue={{text: t('colors.bright', {percent: Math.round((1 - at.y) * 100)})}}
          accessibilityActions={ACTIONS}
          onAccessibilityAction={event =>
            onDrop(colorAt(h, {x: at.x, y: Math.min(1, Math.max(0, at.y - up(event) * SHADE_STEP))}, range))
          }
          testID="color-square">
          <View style={styles.fill}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="strong" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#FFFFFF" />
                  <Stop offset="1" stopColor={hsvToHex({h, s: range.s, v: 1})} />
                </LinearGradient>
                <LinearGradient id="bright" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#000000" stopOpacity={1 - range.to} />
                  <Stop offset="1" stopColor="#000000" stopOpacity={1 - range.from} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#strong)" />
              <Rect width="100%" height="100%" fill="url(#bright)" />
            </Svg>
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.mark,
              {
                left: at.x * shade.size.width - MARK / 2,
                top: at.y * shade.size.height - MARK / 2,
                backgroundColor: hsvToHex(hsv),
              },
            ]}
          />
        </View>
      </GestureDetector>
      <GestureDetector gesture={hue.gesture}>
        <View
          onLayout={hue.onLayout}
          style={styles.strip}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t('colors.hue')}
          accessibilityValue={{min: 0, max: 360, now: Math.round(h)}}
          accessibilityActions={ACTIONS}
          onAccessibilityAction={event => onDrop({...hsv, h: (h + up(event) * HUE_STEP + 360) % 360})}
          testID="color-hue">
          <View style={styles.band}>
            <Svg width="100%" height={STRIP}>
              <Defs>
                <LinearGradient id="hues" x1="0" y1="0" x2="1" y2="0">
                  {HUES.map(each => (
                    <Stop key={each} offset={each / 360} stopColor={hsvToHex({h: each, s: 1, v: 1})} />
                  ))}
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#hues)" />
            </Svg>
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.mark,
              {
                left: (h / 360) * hue.size.width - MARK / 2,
                top: (TOUCH - MARK) / 2,
                backgroundColor: hsvToHex({h, s: 1, v: 1}),
              },
            ]}
          />
        </View>
      </GestureDetector>
    </View>
  );
};

const MARK = 28;
const STRIP = 22;
const TOUCH = 48;

const styles = StyleSheet.create({
  square: {height: 200},
  fill: {flex: 1, borderRadius: RADIUS.md, overflow: 'hidden'},
  strip: {height: TOUCH, justifyContent: 'center', marginTop: SPACE.sm},
  band: {borderRadius: RADIUS.full, overflow: 'hidden'},
  // White inside a dark line: seen on every colour.
  mark: {
    position: 'absolute',
    width: MARK,
    height: MARK,
    borderRadius: RADIUS.full,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.45)',
  },
});
