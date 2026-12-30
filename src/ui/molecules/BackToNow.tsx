import React from 'react';
import {StyleSheet} from 'react-native';
import Animated from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Pill} from '../atoms/Pill';
import {useBottomBarSpace} from '../context/BottomBarContext';
import {useUndo} from '../context/UndoContext';
import {RADIUS, SPACE} from '../globalStyles';
import {APPEAR, VANISH} from '../motion';

interface BackToNowProps {
  /** Whether another time than now is shown. */
  away: boolean;
  /** Where it goes: "Today", "This week", "This month". */
  label: string;
  onPress: () => void;
}

/** Level with the middle of the add button (56 high, 15 above the bar), which it stands beside. */
const ABOVE = 25;

/** On any tab that shows another day, week or month: the one way back to now, always in this corner. */
export const BackToNow: React.FC<BackToNowProps> = ({away, label, onPress}) => {
  const insets = useSafeAreaInsets();
  const barSpace = useBottomBarSpace();
  const {fabLift} = useUndo();
  return away ? (
    <Animated.View
      entering={APPEAR}
      exiting={VANISH}
      style={[styles.spot, {bottom: ABOVE + barSpace + fabLift, left: insets.left + SPACE.lg}]}>
      <Pill tone="primary" icon="undo-2" label={label} onPress={onPress} testID="go-now" />
    </Animated.View>
  ) : null;
};

const styles = StyleSheet.create({
  spot: {position: 'absolute', zIndex: 1, borderRadius: RADIUS.full, elevation: 6},
});
