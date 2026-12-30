import React, {useEffect} from 'react';
import {StyleSheet, type StyleProp, type ViewStyle} from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

interface GrowBarProps {
  /** Its length as a share of the room it has, 0 to 1. */
  share: number;
  /** `up` stands on its foot, `along` starts at the line's start. */
  direction: 'up' | 'along';
  /** Left out for a bar whose children colour it. */
  color?: string;
  children?: React.ReactNode;
  /** Its place in the chart: each bar starts a moment after the one before. */
  index?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const GROW_MS = 520;
const STAGGER_MS = 22;
/** The stagger stops adding up here, so a month's last bar is not late. */
const STAGGER_MOST = 14;

/** A chart's bar that grows to its length, and moves to a new one. With motion turned off it is just there. */
export const GrowBar: React.FC<GrowBarProps> = ({share, direction, color, index = 0, style, testID, children}) => {
  const length = useSharedValue(0);
  useEffect(() => {
    length.value = withDelay(
      Math.min(index, STAGGER_MOST) * STAGGER_MS,
      withTiming(share, {
        duration: GROW_MS,
        easing: Easing.bezier(0.2, 0.9, 0.25, 1),
        reduceMotion: ReduceMotion.System,
      }),
      ReduceMotion.System,
    );
  }, [length, share, index]);
  const grown = useAnimatedStyle(() =>
    direction === 'up' ? {height: `${length.value * 100}%`} : {width: `${length.value * 100}%`},
  );
  return (
    <Animated.View
      testID={testID}
      style={[direction === 'up' ? styles.up : styles.along, {backgroundColor: color}, style, grown]}>
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  up: {width: '100%', borderRadius: 6},
  along: {height: '100%', borderRadius: 6},
});
