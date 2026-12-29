import {useCallback} from 'react';
import {useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {PRESS} from '../motion';

/** A button that gives a little under the finger: `pressed` goes on an Animated.View round it. */
export const usePressIn = (depth = 0.94) => {
  const scale = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({transform: [{scale: scale.value}]}));
  const onPressIn = useCallback(() => {
    scale.value = withTiming(depth, PRESS);
  }, [depth, scale]);
  const onPressOut = useCallback(() => {
    scale.value = withTiming(1, PRESS);
  }, [scale]);
  return {pressed, onPressIn, onPressOut};
};
