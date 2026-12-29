import React, {useEffect} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';
import Animated, {useAnimatedStyle, useSharedValue, withSpring} from 'react-native-reanimated';
import {useTurnedOn} from '../hooks/useTurnedOn';
import {POP} from '../motion';

interface PopProps {
  /** Turning true makes it spring up; being true when first drawn does not. */
  when: boolean;
  /** How small it starts. */
  from?: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Springs up to its size when something about it comes true. */
export const Pop: React.FC<PopProps> = ({when, from = 0.6, children, style}) => {
  const times = useTurnedOn(when);
  const scale = useSharedValue(1);
  useEffect(() => {
    if (times > 0) {
      scale.value = from;
      scale.value = withSpring(1, POP);
    }
  }, [from, scale, times]);
  const popped = useAnimatedStyle(() => ({transform: [{scale: scale.value}]}));
  return <Animated.View style={[style, popped]}>{children}</Animated.View>;
};
