import type {Hsv} from '../../domain/colorMath';
import type {ColorSlot} from '../../ui/ownColors';
import type {ThemeColors} from '../../ui/hooks/useThemeColors';

/** Where each picked colour is seen in the palette. */
export const SLOT_TOKENS = {
  accent: 'accent',
  hero: 'hero',
  page: 'primaryBackground',
  card: 'containerColor',
  quiet: 'controlFill',
  text: 'primaryText',
} as const satisfies Record<ColorSlot, keyof ThemeColors>;

/** The part of all colours the square shows: how strong at most, and how bright from and to. */
export interface ColorRange {
  s: number;
  from: number;
  to: number;
}

const DARK_GROUND: ColorRange = {s: 1, from: 0, to: 0.4};
const LIGHT_GROUND: ColorRange = {s: 0.35, from: 0.8, to: 1};

/**
 * The whole square is of use: a dark theme's background is chosen among dark colours, not from a square
 * of which nine tenths would be made darker again.
 */
export const RANGES: Readonly<Record<'light' | 'dark', Readonly<Record<ColorSlot, ColorRange>>>> = {
  dark: {
    accent: {s: 1, from: 0.4, to: 1},
    hero: {s: 1, from: 0, to: 0.6},
    page: DARK_GROUND,
    card: DARK_GROUND,
    quiet: DARK_GROUND,
    text: {s: 0.4, from: 0.7, to: 1},
  },
  light: {
    accent: {s: 1, from: 0, to: 0.85},
    hero: {s: 1, from: 0, to: 0.6},
    page: LIGHT_GROUND,
    card: LIGHT_GROUND,
    quiet: LIGHT_GROUND,
    text: {s: 1, from: 0, to: 0.45},
  },
};

const share = (value: number): number => Math.min(1, Math.max(0, value));

/** Where a colour stands on the square, 0 to 1 from the left and from the top. */
export const placeOf = ({s, v}: Hsv, range: ColorRange): {x: number; y: number} => ({
  x: share(s / range.s),
  y: share((range.to - v) / (range.to - range.from)),
});

/** The colour at a place of the square, in the same hue. */
export const colorAt = (h: number, place: {x: number; y: number}, range: ColorRange): Hsv => ({
  h,
  s: share(place.x) * range.s,
  v: range.to - share(place.y) * (range.to - range.from),
});
