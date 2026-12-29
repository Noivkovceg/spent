import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import {useTurnedOn} from '../hooks/useTurnedOn';
import {RADIUS} from '../globalStyles';

interface SparksProps {
  /** Turning true sends them out; being true when first drawn does not. */
  when: boolean;
  color: string;
  /** How wide the mark is that they fly from. */
  size: number;
}

const LASTS_MS = 520;
const COUNT = 8;
const DOT = 4;

const Spark: React.FC<{at: number; flown: SharedValue<number>; color: string; size: number}> = ({
  at,
  flown,
  color,
  size,
}) => {
  const turn = (at / COUNT) * 2 * Math.PI;
  // Every other one goes less far, so that they are a spray and not a ring.
  const far = size * (at % 2 === 0 ? 1.05 : 0.8);
  const moved = useAnimatedStyle(() => ({
    opacity: 1 - flown.value * flown.value,
    transform: [
      {translateX: Math.cos(turn) * (size / 2 + (far - size / 2) * flown.value)},
      {translateY: Math.sin(turn) * (size / 2 + (far - size / 2) * flown.value)},
      {scale: 1 - 0.6 * flown.value},
    ],
  }));
  return <Animated.View style={[styles.spark, {backgroundColor: color}, moved]} />;
};

const Flight: React.FC<Omit<SparksProps, 'when'>> = ({color, size}) => {
  const flown = useSharedValue(0);
  useEffect(() => {
    flown.value = withTiming(1, {duration: LASTS_MS, easing: Easing.out(Easing.cubic)});
  }, [flown]);
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.middle} testID="sparks">
      {Array.from({length: COUNT}, (_, at) => (
        <Spark key={at} at={at} flown={flown} color={color} size={size} />
      ))}
    </View>
  );
};

/** A few dots that fly from a mark the moment it is ticked. Put in the mark; nothing is drawn at any other time. */
export const Sparks: React.FC<SparksProps> = ({when, color, size}) => {
  const times = useTurnedOn(when);
  const [over, setOver] = useState(0);
  const still = useReducedMotion();
  useEffect(() => {
    if (times === 0) {
      return;
    }
    const end = setTimeout(() => setOver(times), LASTS_MS);
    return () => clearTimeout(end);
  }, [times]);
  return times > over && !still ? <Flight key={times} color={color} size={size} /> : null;
};

const styles = StyleSheet.create({
  middle: {...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center'},
  spark: {position: 'absolute', width: DOT, height: DOT, borderRadius: RADIUS.full},
});
