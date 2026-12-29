import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import Animated from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Icon} from './Icons';
import {FabSpot} from './FabSpot';
import type {ThemeColors} from '../hooks/useThemeColors';
import {gs, RADIUS} from '../globalStyles';
import {usePressIn} from '../hooks/usePressIn';
import {useAnySwipeOpen} from '../hooks/useSwipeOpen';
import {useUndo} from '../context/UndoContext';

/**
 * What a screen's add button adds. The button looks the same whatever it adds
 * (H17, owner ruling D-O): a solid ink fill with a white plus, 56 dp; the
 * spoken label says what it adds. `kind` stays so each screen says it.
 */
type AddKind = 'expense' | 'income' | 'person' | 'debt' | 'category' | 'account' | 'rule' | 'habit' | 'note';

interface AddFabProps {
  kind: AddKind;
  onPress: () => void;
  /** Spoken name: what it adds ("Add money in"). */
  label: string;
  colors: ThemeColors;
  hidden?: boolean;
  /** The list is scrolling down (useFabScroll's `fabAway`): the button fades out of the way (X17). */
  scrolledAway?: boolean;
  /** A screen without the tab bar: clear the home indicator itself. */
  aboveSafeArea?: boolean;
}

/** The floating add button of a screen (the middle of its bottom). */
export const AddFab: React.FC<AddFabProps> = ({onPress, label, colors, hidden, scrolledAway, aboveSafeArea}) => {
  const insets = useSafeAreaInsets();
  // A row's revealed actions can reach under it: the button steps aside while one is open (HOME-1).
  const rowOpen = useAnySwipeOpen();
  // The undo strip sits here too (R2): the button lifts above it while it shows (owner ruling C22).
  const {fabLift} = useUndo();
  const {pressed: gives, onPressIn, onPressOut} = usePressIn(0.9);
  const button = (
    // No hit slop: it is large enough, and a tap just beside it is meant for the row there.
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityLabel={label}
      accessibilityRole="button"
      style={({pressed}) => [gs.center, styles.fab, {backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1}]}>
      <Icon name="plus" size={26} color={colors.onAccent} strokeWidth={2.25} />
    </Pressable>
  );
  return (
    <FabSpot hidden={hidden || rowOpen} faded={scrolledAway}>
      <Animated.View
        style={[{marginBottom: (aboveSafeArea ? Math.max(insets.bottom - 10, 0) + 5 : 0) + fabLift}, gives]}>
        {button}
      </Animated.View>
    </FabSpot>
  );
};

const styles = StyleSheet.create({
  fab: {width: 56, height: 56, borderRadius: RADIUS.full},
});
