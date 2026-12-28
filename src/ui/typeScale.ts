/**
 * The app's type scale (design audit 2026-12, owner ruling D-A; B5 build
 * spec §0, X15, P4-C1), at the design's phone sizes. Six steps and nothing between them:
 * 44 hero figure / 32 tab title / 18 bar title / 16 rows / 14 labels /
 * 11 chart ticks and badges only. Size 10 is banned. `micro` is never used
 * for a sentence (more than three words).
 *
 * Text takes a step through `token` on PrimaryText and Amount. A TextInput or
 * an SVG label, which cannot use PrimaryText, takes `typeStyle(token)`.
 */
import type {TextStyle} from 'react-native';

export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold';

export type TypeToken = 'hero' | 'screenTitle' | 'barTitle' | 'body' | 'meta' | 'micro';

interface TypeStep {
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly weight: FontWeight;
  /** Large figures and titles are drawn a little tighter, as in the design. */
  readonly letterSpacing?: number;
}

/** The face for each weight (Inter, bundled). */
export const FONTS: Readonly<Record<FontWeight, string>> = {
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  semibold: 'Inter-SemiBold',
  bold: 'Inter-Bold',
};

/** Every word in the app is Inter (the design's face). No screen draws words in another one. */
export const TYPE: Readonly<Record<TypeToken, TypeStep>> = {
  /** The one big figure of a screen (tabular through Amount). */
  hero: {fontSize: 44, lineHeight: 50, weight: 'semibold', letterSpacing: -1.6},
  /** A tab's own title. */
  screenTitle: {fontSize: 32, lineHeight: 38, weight: 'bold', letterSpacing: -0.8},
  /** A pushed screen's or a sheet's title. */
  barTitle: {fontSize: 18, lineHeight: 24, weight: 'semibold', letterSpacing: -0.3},
  /** Rows and sentences. Amounts in rows are semibold (Amount's default). */
  body: {fontSize: 16, lineHeight: 22, weight: 'regular'},
  /** Labels, subtitles, section headings, errors. */
  meta: {fontSize: 14, lineHeight: 19, weight: 'regular'},
  /** Chart ticks and badges only; never a sentence. */
  micro: {fontSize: 11, lineHeight: 14, weight: 'medium'},
};

/** Bar and screen titles do not grow like content (HIG): they stop at 1.3× the OS text size. */
export const TITLE_FONT_CAP = 1.3;

/** The tokens that stop growing at TITLE_FONT_CAP. */
export const isTitleToken = (token: TypeToken): boolean => token === 'barTitle' || token === 'screenTitle';

/** A token as a plain style, for a TextInput or a chart label that cannot be a PrimaryText. */
export const typeStyle = (
  token: TypeToken,
  weight: FontWeight = TYPE[token].weight,
): Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontFamily'> => ({
  fontSize: TYPE[token].fontSize,
  lineHeight: TYPE[token].lineHeight,
  fontFamily: FONTS[weight],
});
