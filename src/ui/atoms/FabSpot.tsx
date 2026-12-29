import React, {useEffect, useRef} from 'react';
import {Animated, StyleSheet} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useBottomBarSpace} from '../context/BottomBarContext';

/** How long the button takes to fade out or back (X17). */
const FADE_MS = 150;
/** Above the tab bar, or the screen's bottom. */
const ABOVE = 15;

interface FabSpotProps {
  children: React.ReactNode;
  /** Gone (display none): a row's swipe actions are open. */
  hidden?: boolean;
  /**
   * Faded out while the list scrolls down (X17), so it does not sit on what is
   * read. Still in the accessibility tree; useFabScroll never fades it
   * while a screen reader is on.
   */
  faded?: boolean;
}

/**
 * Where a screen's floating button sits: the middle of the bottom. A row ends in what is tapped or
 * read off (Start, today's tick, the amount) and begins with its tick or picture, so in either corner
 * the button lay on one of them. In landscape the navigation bar is on a side: the middle is of what
 * is left (2.8, Moto g84).
 */
export const FabSpot: React.FC<FabSpotProps> = ({children, hidden = false, faded = false}) => {
  const insets = useSafeAreaInsets();
  // On a tab it is above the floating bar, not behind it.
  const barSpace = useBottomBarSpace();
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(opacity, {toValue: faded ? 0 : 1, duration: FADE_MS, useNativeDriver: true}).start();
  }, [faded, opacity]);
  return (
    <Animated.View
      testID="fab-spot"
      // The row across the screen is not the button: a tap beside it goes to the page.
      pointerEvents={faded ? 'none' : 'box-none'}
      style={[
        styles.spot,
        {left: insets.left, right: insets.right, bottom: ABOVE + barSpace, opacity},
        hidden && styles.hidden,
      ]}>
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  spot: {position: 'absolute', zIndex: 1, alignItems: 'center'},
  hidden: {display: 'none'},
});
