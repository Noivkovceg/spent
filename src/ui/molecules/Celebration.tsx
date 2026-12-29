import React, {useEffect, useMemo, useState} from 'react';
import {StyleSheet, View, useWindowDimensions} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import {onCelebrate} from '../celebrate';
import {useThemeColors} from '../hooks/useThemeColors';

const LASTS_MS = 1900;
const PIECES = 34;
/** Beside the accent, so that a grey one has a feast too. */
const PAPER = ['#F2B84B', '#E8705A', '#4FA3A5', '#6C8AE4', '#9B72CF'];

interface Piece {
  /** From which side it is thrown: -1 the left, 1 the right. */
  side: -1 | 1;
  /** How far in and how high it gets, as shares of the screen. */
  across: number;
  up: number;
  spin: number;
  wide: number;
  color: string;
}

const throwPieces = (colors: readonly string[]): Piece[] =>
  Array.from({length: PIECES}, (_, i) => ({
    side: i % 2 === 0 ? -1 : 1,
    across: 0.12 + Math.random() * 0.75,
    up: 0.35 + Math.random() * 0.45,
    spin: (Math.random() < 0.5 ? -1 : 1) * (300 + Math.random() * 600),
    wide: 6 + Math.random() * 5,
    color: colors[i % colors.length] ?? '',
  }));

const Paper: React.FC<{piece: Piece; time: SharedValue<number>; width: number; height: number}> = ({
  piece: {side, across, up, spin, wide, color},
  time,
  width,
  height,
}) => {
  const flying = useAnimatedStyle(() => {
    const now = time.value;
    // Up fast and down slowly: a throw, with the air holding the paper back.
    const risen = 4 * up * now * (1.15 - now);
    return {
      opacity: now > 0.75 ? (1 - now) * 4 : 1,
      transform: [
        {translateX: -side * across * width * (1 - (1 - now) * (1 - now))},
        {translateY: -risen * height},
        {rotate: `${spin * now}deg`},
        {rotateX: `${spin * 1.7 * now}deg`},
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.paper,
        side === -1 ? styles.left : styles.right,
        {top: height * 0.72, width: wide, height: wide * 1.6, backgroundColor: color},
        flying,
      ]}
    />
  );
};

const Feast: React.FC = () => {
  const {width, height} = useWindowDimensions();
  const colors = useThemeColors();
  const pieces = useMemo(() => throwPieces([colors.accent, ...PAPER]), [colors.accent]);
  const time = useSharedValue(0);
  useEffect(() => {
    time.value = withTiming(1, {duration: LASTS_MS, easing: Easing.linear});
  }, [time]);
  return (
    <View
      testID="celebration"
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}>
      {pieces.map((piece, i) => (
        <Paper key={i} piece={piece} time={time} width={width} height={height} />
      ))}
    </View>
  );
};

/** Confetti over the page for a moment, when something calls `celebrate`; none where motion is turned off. */
export const Celebration: React.FC = () => {
  const [feast, setFeast] = useState<number | null>(null);
  const still = useReducedMotion();
  useEffect(() => onCelebrate(() => setFeast(was => (was ?? 0) + 1)), []);
  useEffect(() => {
    if (feast === null) {
      return;
    }
    const end = setTimeout(() => setFeast(null), LASTS_MS);
    return () => clearTimeout(end);
  }, [feast]);
  return feast === null || still ? null : <Feast key={feast} />;
};

const styles = StyleSheet.create({
  paper: {position: 'absolute', borderRadius: 2},
  left: {left: -12},
  right: {right: -12},
});
