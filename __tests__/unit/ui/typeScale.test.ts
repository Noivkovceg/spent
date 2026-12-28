/**
 * The type scale (design audit 2026-12, D-A; B5 build spec §0, X15, P4-C1):
 * six steps, at the design's sizes: 44 / 32 / 18 / 16 / 14 / 11, each with its line height and
 * weight. Size 10 is gone. Bar and screen titles stop growing at 1.3×.
 */
import {FONTS, TITLE_FONT_CAP, TYPE, typeStyle, type TypeToken} from '../../../src/ui/typeScale';

it('has the six ruled steps with their line heights and weights', () => {
  expect(TYPE).toEqual({
    hero: {fontSize: 44, lineHeight: 50, weight: 'semibold', letterSpacing: -1.6},
    screenTitle: {fontSize: 32, lineHeight: 38, weight: 'bold', letterSpacing: -0.8},
    barTitle: {fontSize: 18, lineHeight: 24, weight: 'semibold', letterSpacing: -0.3},
    body: {fontSize: 16, lineHeight: 22, weight: 'regular'},
    meta: {fontSize: 14, lineHeight: 19, weight: 'regular'},
    micro: {fontSize: 11, lineHeight: 14, weight: 'medium'},
  });
});

it('never goes below 11, and every line is taller than its text', () => {
  for (const token of Object.keys(TYPE) as TypeToken[]) {
    expect(TYPE[token].fontSize).toBeGreaterThanOrEqual(11);
    expect(TYPE[token].lineHeight).toBeGreaterThan(TYPE[token].fontSize);
  }
});

it('caps titles at 1.3× the OS text size', () => {
  expect(TITLE_FONT_CAP).toBe(1.3);
});

it('gives a text input or chart label the same size, line and face as a token', () => {
  expect(typeStyle('body')).toEqual({fontSize: 16, lineHeight: 22, fontFamily: FONTS.regular});
  expect(typeStyle('micro')).toEqual({fontSize: 11, lineHeight: 14, fontFamily: FONTS.medium});
  expect(typeStyle('meta', 'semibold')).toEqual({fontSize: 14, lineHeight: 19, fontFamily: FONTS.semibold});
});
