import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {TAB_BAR_MAX_WIDTH, TAB_BAR_SIDE} from './tabBarLayout';

/** Where the tab bar and the strip over it stand: off both sides, and in the middle of a phone held sideways. */
export const BarPlace: React.FC<{bottom: number; children: React.ReactNode}> = ({bottom, children}) => {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={[styles.place, {bottom, left: TAB_BAR_SIDE + insets.left, right: TAB_BAR_SIDE + insets.right}]}>
      <View style={styles.width}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  place: {position: 'absolute', alignItems: 'center'},
  width: {width: '100%', maxWidth: TAB_BAR_MAX_WIDTH},
});
