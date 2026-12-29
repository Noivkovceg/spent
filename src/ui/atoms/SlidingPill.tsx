import React, {useEffect} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {GLIDE} from '../motion';

interface SlidingPillProps {
  /** Which of the places it is on. */
  at: number;
  /** How many equal places there are beside each other. */
  places: number;
  color: string;
  radius: number;
  /** The room between the edge of the row and the places. */
  inset?: number;
  /** The room round the pill inside its place. */
  gap?: number;
}

/** What the chosen one of a row stands on; it slides there from the one before. Drawn first, under the words. */
export const SlidingPill: React.FC<SlidingPillProps> = ({at, places, color, radius, inset = 0, gap = 0}) => {
  const place = useSharedValue(at);
  useEffect(() => {
    place.value = withTiming(at, GLIDE);
  }, [at, place]);
  const slid = useAnimatedStyle(() => ({left: `${(place.value * 100) / places}%`}));
  return (
    <View pointerEvents="none" style={[styles.row, {top: inset, bottom: inset, left: inset, right: inset}]}>
      <Animated.View style={[styles.place, {width: `${100 / places}%`, padding: gap}, slid]}>
        <View testID="sliding-pill" style={[styles.pill, {backgroundColor: color, borderRadius: radius}]} />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {position: 'absolute'},
  place: {position: 'absolute', top: 0, bottom: 0},
  pill: {flex: 1},
});
