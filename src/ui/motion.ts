import {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutDown,
  LinearTransition,
  ReduceMotion,
} from 'react-native-reanimated';

/**
 * How things move (Spent): short, starting fast and settling, and not at all where the phone's own motion is
 * turned off (`ReduceMotion.System`, in every one of these). Every new movement takes its values from here.
 */
const EASE = Easing.bezier(0.2, 0.9, 0.25, 1);

/** Something sliding to its new place under the finger's eye: a switch, the pill of a choice. */
export const GLIDE = {duration: 240, easing: EASE, reduceMotion: ReduceMotion.System};

/** Something that springs up when it is ticked. */
export const POP = {damping: 13, stiffness: 320, mass: 0.5, reduceMotion: ReduceMotion.System} as const;

/** Pressed in and let go. */
export const PRESS = {duration: 110, easing: EASE, reduceMotion: ReduceMotion.System};

/** A card or a bar that comes up from a little below. */
export const RISE = FadeInDown.duration(300).easing(EASE).reduceMotion(ReduceMotion.System);
export const SINK = FadeOutDown.duration(180).reduceMotion(ReduceMotion.System);

/** One of several that comes, goes, or makes room for the others. */
export const APPEAR = FadeIn.duration(220).reduceMotion(ReduceMotion.System);
export const VANISH = FadeOut.duration(140).reduceMotion(ReduceMotion.System);
export const MAKE_ROOM = LinearTransition.duration(260).easing(EASE).reduceMotion(ReduceMotion.System);
