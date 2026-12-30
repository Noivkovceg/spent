/**
 * The app in colours picked by hand (Spent 3.3): whatever is picked, everything reads. The pairs are those
 * of scripts/contrast-check.mjs, which holds them for Spent's own colours.
 */
import {contrast, hsvToHex, luminance} from '../../../src/domain/colorMath';
import {ACCENTS, ACCENT_NAMES} from '../../../src/ui/accents';
import {paletteOf, type ThemeColors} from '../../../src/ui/context/ThemeContext';
import {COLOR_SLOTS, NO_OWN_COLORS, withColor, type OwnColors} from '../../../src/ui/ownColors';
import {accentRoles, nearestAccent} from '../../../src/ui/ownPalette';

type Pair = readonly [keyof ThemeColors, keyof ThemeColors, number];
const GROUNDS = ['primaryBackground', 'containerColor', 'secondaryAccent'] as const;
const PAIRS: readonly Pair[] = [
  ...GROUNDS.flatMap(ground =>
    (['primaryText', 'secondaryText', 'positive', 'owed', 'attention', 'danger', 'error', 'accent'] as const).map(
      (words): Pair => [words, ground, 4.5],
    ),
  ),
  ...GROUNDS.map((ground): Pair => ['inputBorder', ground, 3]),
  ['primaryText', 'controlRaised', 4.5],
  ['onInk', 'primaryText', 4.5],
  ['onInk', 'attention', 4.5],
  ['onDanger', 'danger', 4.5],
  ['onDanger', 'owed', 4.5],
  ['onDisabled', 'disabledFill', 4],
  ['onAccent', 'accent', 4.5],
  ['onAccentSoft', 'controlFill', 4.5],
  ['onAccentSoft', 'accentSoft', 4.5],
  ['onHero', 'hero', 4.5],
  ['onHero', 'heroRaise', 4.5],
  ['onHeroQuiet', 'hero', 4.5],
  ['onHeroQuiet', 'heroRaise', 4.5],
  ['heroAccent', 'hero', 4.5],
  ['heat1', 'secondaryAccent', 1.5],
  ['heat2', 'heat1', 1.5],
  ['heat3', 'heat2', 1.5],
  ['heat4', 'heat3', 1.5],
  ['primaryText', 'heat1', 4.5],
  ['primaryText', 'heat2', 4.5],
  ['onAccent', 'heat3', 4.5],
  ['onAccent', 'heat4', 4.5],
];

/** The pairs that do not read, in words. */
const unread = (colors: ThemeColors): string[] =>
  PAIRS.filter(([words, ground, least]) => contrast(colors[words], colors[ground]) < least).map(
    ([words, ground]) =>
      `${words} ${colors[words]} on ${ground} ${colors[ground]}: ${contrast(colors[words], colors[ground]).toFixed(2)}`,
  );

/** The same "random" numbers every time. */
const dice = (seed: number) => () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
const anyColor = (roll: () => number): string => hsvToHex({h: roll() * 360, s: roll(), v: roll()});

describe.each(['light', 'dark'] as const)('in the %s theme', theme => {
  it('reads in 200 sets of colours picked with closed eyes', () => {
    const roll = dice(theme === 'light' ? 11 : 12);
    for (let round = 0; round < 200; round++) {
      let own: OwnColors = NO_OWN_COLORS;
      for (const slot of COLOR_SLOTS) {
        // Some picked and some not: what follows has to read as well.
        own = roll() < 0.6 ? withColor(own, theme, slot, anyColor(roll)) : own;
      }
      const accent = ACCENT_NAMES[round % ACCENT_NAMES.length] ?? 'green';
      expect({own, unread: unread(paletteOf(theme, accent, own))}).toEqual({own, unread: []});
    }
  });

  it.each(['#000000', '#FFFFFF', '#0000FF', '#FFFF00', '#FF0000'])('reads with %s everywhere', color => {
    const own = COLOR_SLOTS.reduce((all, slot) => withColor(all, theme, slot, color), NO_OWN_COLORS);
    expect(unread(paletteOf(theme, 'green', own))).toEqual([]);
  });
});

it('is the ready palette until something is picked', () => {
  expect(paletteOf('dark', 'blue', NO_OWN_COLORS)).toBe(paletteOf('dark', 'blue', NO_OWN_COLORS));
  expect(paletteOf('dark', 'blue', NO_OWN_COLORS).accent).toBe(ACCENTS.blue.dark.accent);
});

it('shows a readable pick exactly as it was picked', () => {
  const picked = {...NO_OWN_COLORS, accent: '#FFA0E0', dark: {page: '#0A1024', card: '#141C38', quiet: '#22305C'}};
  expect(paletteOf('dark', 'green', picked)).toMatchObject({
    accent: '#FFA0E0',
    primaryBackground: '#0A1024',
    containerColor: '#141C38',
    controlFill: '#22305C',
  });
});

it('lets the cards and buttons follow a new background, each a step above it', () => {
  const colors = paletteOf('dark', 'green', withColor(NO_OWN_COLORS, 'dark', 'page', '#0A1024'));
  const [page, card, quiet] = [colors.primaryBackground, colors.containerColor, colors.controlFill].map(luminance);
  expect(card).toBeGreaterThan(page ?? 1);
  expect(quiet).toBeGreaterThan(card ?? 1);
  expect(colors.containerColor).not.toBe('#161C19');
});

it('gives the widgets the big card that was picked, and an accent of any colour its own', () => {
  const own = withColor(NO_OWN_COLORS, 'dark', 'hero', '#3A1040');
  expect(accentRoles('teal', own, 'dark').hero).toBe('#3A1040');
  expect(accentRoles('teal', own, 'light')).toBe(ACCENTS.teal.light);
  expect(accentRoles('teal', {...NO_OWN_COLORS, accent: '#FF8800'}, 'dark').hero).not.toBe(ACCENTS.teal.dark.hero);
});

it('finds the ready accent nearest to a colour, for the icon', () => {
  for (const name of ACCENT_NAMES) {
    expect(nearestAccent(ACCENTS[name].light.accent)).toBe(name);
  }
  expect(nearestAccent('#888888')).toBe('graphite');
  expect(nearestAccent('#FF7700')).toBe('copper');
});
