import React, {useEffect} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {useThemeColors} from '../hooks/useThemeColors';
import {GLIDE} from '../motion';

/** How far the knob goes from off to on. */
const WAY = 18;

/**
 * The drawn switch at the end of a ToggleRow (canvas a-settings; X8): a
 * 44 × 26 track, `positive` when on, with a white knob. It only shows the
 * state, its knob sliding over; the row is the control (role switch, checked), so it is hidden from
 * assistive tech.
 */
export const Toggle: React.FC<{on: boolean}> = ({on}) => {
  const colors = useThemeColors();
  const along = useSharedValue(on ? WAY : 0);
  useEffect(() => {
    along.value = withTiming(on ? WAY : 0, GLIDE);
  }, [along, on]);
  const slid = useAnimatedStyle(() => ({transform: [{translateX: along.value}]}));
  return (
    <View
      testID={on ? 'toggle-on' : 'toggle-off'}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.track, {backgroundColor: on ? colors.accent : colors.inputBorder}]}>
      <Animated.View style={[styles.knob, {backgroundColor: colors.sameWhite}, slid]} />
    </View>
  );
};

const styles = StyleSheet.create({
  track: {width: 44, height: 26, borderRadius: 13},
  knob: {position: 'absolute', top: 3, left: 3, width: 20, height: 20, borderRadius: 10},
});
