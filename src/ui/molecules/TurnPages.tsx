import React, {useCallback, useLayoutEffect, useMemo, useRef, type ReactNode} from 'react';
import {StyleSheet, View, useWindowDimensions} from 'react-native';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';
import {useTranslation} from 'react-i18next';
import {PrimaryText} from '../atoms/PrimaryText';
import {SPACE, gs} from '../globalStyles';
import {useHintSeen} from '../hooks/useHintSeen';
import {usePreference} from '../hooks/usePreference';
import {useThemeColors} from '../hooks/useThemeColors';
import {GLIDE} from '../motion';
import {turnedPagePreference} from '../turnedPage';

interface TurnPagesProps {
  /** The time shown, as text that sorts by date (a day, a month's key): a change slides the page in from its side. */
  at: string;
  /** Which kind of time that is (a day, a week): a change of it is no step, so nothing comes in from a side. */
  of?: string;
  /** To the time before (-1) or after (1). */
  onTurn: (delta: -1 | 1) => void;
  /** False on the last one there is: the page gives a little under the finger and comes back. */
  canGoForward: boolean;
  /** Nothing on the page has a time yet: a swipe goes nowhere (but is still one, not a press on what is under it). */
  off?: boolean;
  /** Stands still over the page, and takes the swipe as well: the bar that names the time. */
  head?: ReactNode;
  children: ReactNode;
}

/** How far a finger goes sideways before it is a swipe: past a row's own (10), so a row that slides comes first. */
const SIDEWAYS = 24;
/** Gone this far up or down first, it is scrolling. */
const UPDOWN = 14;
/** The share of the width, or the speed, that turns the page. */
const FAR = 0.24;
const FAST = 550;
/** How much of the finger's way the page goes, and how much where there is nothing further. */
const FOLLOWS = 0.7;
const HELD = 0.16;
/** Where the next page comes in from, as a share of the width. */
const FROM = 0.3;
/** A page that was let go of and never changed (nothing there after all) is put back after this long. */
const PUT_BACK_MS = 350;
/** The views in which the line about swiping is shown, until the first swipe. */
const HINT_VIEWS = 4;

/**
 * Sideways is time, on every tab: a swipe to the right shows the day, week or month before, one to the
 * left the one after, as the arrows in the title do. The page follows the finger, and the new one comes
 * in from the side it lies on, whichever way it was asked for.
 */
export const TurnPages: React.FC<TurnPagesProps> = ({at, of, onTurn, canGoForward, off = false, head, children}) => {
  const {width} = useWindowDimensions();
  const still = useReducedMotion();
  const moved = useSharedValue(0);
  const seen = useSharedValue(1);

  const shown = useRef({at, of});
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = {at, of};
    if (before.at === at || before.of !== of) {
      return;
    }
    const later = at > before.at;
    moved.value = withSequence(withTiming((later ? FROM : -FROM) * width, {duration: 0}), withTiming(0, GLIDE));
    seen.value = withSequence(withTiming(0, {duration: 0}), withTiming(1, GLIDE));
  }, [at, of, width, moved, seen]);

  const turn = useCallback(
    (delta: -1 | 1) => {
      turnedPagePreference.set(true);
      onTurn(delta);
    },
    [onTurn],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .withTestId('turn-pages')
        // Two fingers are for looking closer (the calendar), not for turning.
        .maxPointers(1)
        .activeOffsetX([-SIDEWAYS, SIDEWAYS])
        .failOffsetY([-UPDOWN, UPDOWN])
        .onUpdate(({translationX}) => {
          if (!still && !off) {
            moved.value = translationX * (translationX < 0 && !canGoForward ? HELD : FOLLOWS);
          }
        })
        .onEnd(({translationX, velocityX}, finished) => {
          // Broken off (the phone's own back gesture, a call): onFinalize puts the page back.
          if (!finished) {
            return;
          }
          const way = translationX < 0 ? 1 : -1;
          // A flick back at the end takes it back.
          const speed = velocityX * -way;
          const turns =
            !off &&
            (way < 0 || canGoForward) &&
            speed > -FAST &&
            (Math.abs(translationX) > width * FAR || speed > FAST);
          if (!turns) {
            moved.value = withTiming(0, GLIDE);
            return;
          }
          moved.value = withDelay(PUT_BACK_MS, withTiming(0, GLIDE));
          scheduleOnRN(turn, way);
        })
        .onFinalize((_event, success) => {
          if (!success) {
            moved.value = withTiming(0, GLIDE);
          }
        }),
    [canGoForward, moved, off, still, turn, width],
  );
  const sliding = useAnimatedStyle(() => ({opacity: seen.value, transform: [{translateX: moved.value}]}));

  return (
    <GestureDetector gesture={pan}>
      <View style={gs.flex1} collapsable={false}>
        {head}
        {off ? null : <SwipeHint />}
        <Animated.View style={[gs.flex1, sliding]}>{children}</Animated.View>
      </View>
    </GestureDetector>
  );
};

/** One quiet line that says it can be swiped, until it has been. */
const SwipeHint: React.FC = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const known = usePreference(turnedPagePreference);
  const view = useHintSeen('sideways', !known);
  if (known || view > HINT_VIEWS) {
    return null;
  }
  return (
    <PrimaryText token="meta" color={colors.secondaryText} style={styles.hint} testID="swipe-hint">
      {t('common.swipeHint')}
    </PrimaryText>
  );
};

const styles = StyleSheet.create({
  hint: {textAlign: 'center', marginBottom: SPACE.md},
});
