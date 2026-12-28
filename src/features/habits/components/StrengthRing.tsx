import React, {useEffect} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {Easing, ReduceMotion, useAnimatedProps, useSharedValue, withTiming} from 'react-native-reanimated';
import Svg, {Circle} from 'react-native-svg';
import {Icon} from '../../../ui/atoms/Icons';
import {hexToRgba} from '../../../ui/colorUtils';

interface StrengthRingProps {
  /** 0 to 1. */
  strength: number;
  color: string;
  /** The habit's icon, in the middle. */
  icon: string | null;
  size?: number;
}

const STROKE = 3;
const FILL_MS = 600;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** A habit's icon with its strength round it: an arc that fills up as the habit gets stronger. */
export const StrengthRing: React.FC<StrengthRingProps> = ({strength, color, icon, size = 40}) => {
  const radius = (size - STROKE) / 2;
  const around = 2 * Math.PI * radius;
  const share = useSharedValue(0);
  useEffect(() => {
    share.value = withTiming(Math.min(1, Math.max(0, strength)), {
      duration: FILL_MS,
      easing: Easing.bezier(0.2, 0.9, 0.25, 1),
      reduceMotion: ReduceMotion.System,
    });
  }, [share, strength]);
  const arc = useAnimatedProps(() => ({strokeDashoffset: around * (1 - share.value)}));
  const middle = size / 2;
  return (
    <View style={{width: size, height: size}} importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} style={styles.turned}>
        <Circle
          cx={middle}
          cy={middle}
          r={radius}
          stroke={hexToRgba(color, 0.2)}
          strokeWidth={STROKE}
          fill={hexToRgba(color, 0.12)}
        />
        <AnimatedCircle
          cx={middle}
          cy={middle}
          r={radius}
          stroke={color}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${around} ${around}`}
          fill="none"
          animatedProps={arc}
        />
      </Svg>
      <View style={styles.glyph}>
        <Icon dynamicName={icon ?? 'target'} size={Math.round(size * 0.45)} color={color} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  // The arc begins at the top, not at three o'clock.
  turned: {transform: [{rotate: '-90deg'}]},
  glyph: {...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center'},
});
