import React from 'react';
import {StyleSheet} from 'react-native';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import Animated, {ReduceMotion, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';
import type {DiaryPhoto} from '../../domain/diary';
import {Photo} from '../atoms/Photo';

interface ZoomablePhotoProps {
  photo: DiaryPhoto;
  width: number;
  height: number;
  /** Whether it is drawn larger than whole; the page then does not turn. */
  zoomed: boolean;
  onZoomed: (zoomed: boolean) => void;
  onTap: () => void;
}

const MOST = 4;
/** What two taps make it. */
const CLOSER = 2.5;
const SETTLE = {duration: 220, reduceMotion: ReduceMotion.System};

/** One photo whole; two fingers or two taps bring it closer, and one finger then moves it about. */
export const ZoomablePhoto: React.FC<ZoomablePhotoProps> = ({photo, width, height, zoomed, onZoomed, onTap}) => {
  const scale = useSharedValue(1);
  const from = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const fromX = useSharedValue(0);
  const fromY = useSharedValue(0);

  const settle = (to: number) => {
    'worklet';
    scale.value = withTiming(to, SETTLE);
    if (to === 1) {
      x.value = withTiming(0, SETTLE);
      y.value = withTiming(0, SETTLE);
    }
    scheduleOnRN(onZoomed, to > 1);
  };
  const pinch = Gesture.Pinch()
    .onStart(() => {
      from.value = scale.value;
    })
    .onUpdate(event => {
      scale.value = Math.min(MOST, Math.max(0.8, from.value * event.scale));
    })
    .onEnd(() => {
      settle(scale.value < 1.1 ? 1 : scale.value);
    });
  const pan = Gesture.Pan()
    .enabled(zoomed)
    .onStart(() => {
      fromX.value = x.value;
      fromY.value = y.value;
    })
    .onUpdate(event => {
      // No further than its own edge.
      const roomX = (width * (scale.value - 1)) / 2;
      const roomY = (height * (scale.value - 1)) / 2;
      x.value = Math.min(roomX, Math.max(-roomX, fromX.value + event.translationX));
      y.value = Math.min(roomY, Math.max(-roomY, fromY.value + event.translationY));
    });
  const twice = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      settle(scale.value > 1 ? 1 : CLOSER);
    });
  const once = Gesture.Tap().onEnd(() => {
    scheduleOnRN(onTap);
  });
  const moved = useAnimatedStyle(() => ({
    transform: [{translateX: x.value}, {translateY: y.value}, {scale: scale.value}],
  }));
  return (
    <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, Gesture.Exclusive(twice, once))}>
      <Animated.View style={[{width, height}, moved]}>
        <Photo photo={photo} fit="contain" style={styles.whole} />
      </Animated.View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({whole: {flex: 1}});
