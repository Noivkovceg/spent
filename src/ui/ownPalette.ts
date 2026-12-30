import {contrast, darkerThan, fromLch, lighterThan, luminance, movedWith, readableOn, toLch} from '../domain/colorMath';
import {ACCENTS, ACCENT_NAMES, type AccentName, type AccentRoles} from './accents';
import type {OwnColors, ThemeOwn} from './ownColors';

/**
 * The app in colours picked by hand (Spent 3.3). Any colour may be picked, and everything still reads: a
 * colour that would not is made as little lighter or darker as it takes. What was not picked follows what
 * was: a card keeps its step above the page. The test of this file holds that for hundreds of picks.
 */
type Theme = 'light' | 'dark';

/** The theme's own colours that follow the picked ones (a part of ThemeContext's). */
interface Followers {
  primaryBackground: string;
  containerColor: string;
  cardBackground: string;
  lightAccent: string;
  secondaryBackground: string;
  secondaryContainerColor: string;
  secondaryAccent: string;
  iconContainer: string;
  controlFill: string;
  controlRaised: string;
  disabledFill: string;
  divider: string;
  primaryText: string;
  secondaryText: string;
  inputBorder: string;
  onDisabled: string;
  onInk: string;
  positive: string;
  owed: string;
  attention: string;
  danger: string;
  error: string;
}

/** A dark theme's page, cards and quiet buttons are no lighter than this, a light theme's no darker. */
const DARK_MOST = 0.04;
const LIGHT_LEAST = 0.72;
/** White words read on the deep card and on what is raised on it. */
const HERO_MOST = 0.07;
const HERO_RAISE_MOST = 0.095;
const TEXT = 4.5;
/** One step of the heatmap from the next. */
const STEP = 1.52;

type Heat = 'heat1' | 'heat2' | 'heat3' | 'heat4';

/** Every role of an accent of any colour: as light as the green's, in its hue and as strong as it is. */
const rolesFrom = (accent: string, theme: Theme): AccentRoles => {
  const model = ACCENTS.green[theme];
  const {c, h} = toLch(accent);
  const strength = c / toLch(model.accent).c;
  const like = (role: string): string => {
    const its = toLch(role);
    return fromLch({l: its.l, c: its.c * strength, h});
  };
  // Cast: fromEntries widens the keys to string; they are the model's own.
  const roles = Object.fromEntries(
    Object.entries(model).map(([name, color]) => [name, like(color)]),
  ) as unknown as AccentRoles;
  return {...roles, accent};
};

/** The deep card in another colour than the accent's. */
const withHero = (roles: AccentRoles, picked: string | undefined): AccentRoles => {
  const hero = darkerThan(picked ?? roles.hero, HERO_MOST);
  const its = toLch(hero);
  const heroRaise =
    picked === undefined
      ? darkerThan(roles.heroRaise, HERO_RAISE_MOST)
      : darkerThan(fromLch({...its, l: its.l + 0.07}), HERO_RAISE_MOST);
  const quiet =
    picked === undefined
      ? roles.onHeroQuiet
      : fromLch({l: toLch(roles.onHeroQuiet).l, c: Math.min(its.c, 0.04), h: its.h});
  return {
    ...roles,
    hero,
    heroRaise,
    onHeroQuiet: readableOn(quiet, [hero, heroRaise], TEXT),
    heroAccent: readableOn(roles.heroAccent, [hero], TEXT),
  };
};

/** The accent's roles in one theme, as picked: one of the eight, or any colour, with its deep card. */
export const accentRoles = (name: AccentName, own: OwnColors, theme: Theme): AccentRoles => {
  const picked = own[theme].hero;
  const roles = own.accent === undefined ? ACCENTS[name][theme] : rolesFrom(own.accent, theme);
  return own.accent === undefined && picked === undefined ? roles : withHero(roles, picked);
};

/** Of the eight the one nearest to any colour: the app's icon comes in these only. */
export const nearestAccent = (color: string): AccentName => {
  const {c, h} = toLch(color);
  if (c < 0.035) {
    return 'graphite';
  }
  const apart = (name: AccentName): number => 1 - Math.cos(toLch(ACCENTS[name].light.accent).h - h);
  return ACCENT_NAMES.filter(name => name !== 'graphite').reduce((best, name) =>
    apart(name) < apart(best) ? name : best,
  );
};

/** The heatmap's four steps, each told from the one before and the first from an empty day. */
const heatFrom = (roles: AccentRoles, empty: string, theme: Theme): Pick<AccentRoles, Heat> => {
  let before = empty;
  const step = (name: Heat): string => {
    const from = luminance(before) + 0.05;
    before =
      theme === 'dark' ? lighterThan(roles[name], from * STEP - 0.05) : darkerThan(roles[name], from / STEP - 0.05);
    return before;
  };
  return {heat1: step('heat1'), heat2: step('heat2'), heat3: step('heat3'), heat4: step('heat4')};
};

/** A theme's colours with the picked ones in their places. */
export const ownPalette = <Base extends Followers>(
  base: Base,
  name: AccentName,
  own: OwnColors,
  theme: Theme,
): Base & AccentRoles => {
  const picked: ThemeOwn = own[theme];
  const roles = accentRoles(name, own, theme);
  const surface = (color: string): string =>
    theme === 'dark' ? darkerThan(color, DARK_MOST) : lighterThan(color, LIGHT_LEAST);
  /** A token that stands beside another moves with it, when that one moved. */
  const follow = (token: string, from: string, to: string): string =>
    to === from ? token : movedWith(token, from, to);

  const page = surface(picked.page ?? base.primaryBackground);
  const card = surface(picked.card ?? follow(base.containerColor, base.primaryBackground, page));
  const second = surface(follow(base.cardBackground, base.containerColor, card));
  const quiet = surface(picked.quiet ?? follow(base.controlFill, base.containerColor, card));
  const grounds = [page, card, second, quiet];
  const heat = heatFrom(roles, quiet, theme);

  const text = readableOn(readableOn(picked.text ?? base.primaryText, grounds, 7), [heat.heat1, heat.heat2], TEXT);
  const on = (color: string): string => readableOn(color, grounds, TEXT);
  const accent = on(roles.accent);
  const accentSoft = surface(roles.accentSoft);
  return {
    ...base,
    ...roles,
    ...heat,
    primaryBackground: page,
    containerColor: card,
    cardBackground: second,
    lightAccent: second,
    secondaryBackground: quiet,
    secondaryContainerColor: quiet,
    secondaryAccent: quiet,
    iconContainer: quiet,
    controlFill: quiet,
    disabledFill: quiet,
    controlRaised: surface(follow(base.controlRaised, base.controlFill, quiet)),
    divider: follow(base.divider, base.containerColor, card),
    primaryText: text,
    secondaryText: readableOn(follow(base.secondaryText, base.primaryText, text), grounds, 5),
    inputBorder: readableOn(base.inputBorder, grounds, 3),
    onDisabled: readableOn(base.onDisabled, [quiet], 4.1),
    // The label on a fill of ink: the page's own colour, which the ink reads on.
    onInk: contrast(base.onInk, text) >= 7 ? base.onInk : page,
    positive: on(base.positive),
    owed: on(base.owed),
    attention: on(base.attention),
    danger: on(base.danger),
    error: on(base.error),
    accent,
    onAccent: readableOn(roles.onAccent, [accent, heat.heat3, heat.heat4], TEXT),
    accentSoft,
    onAccentSoft: readableOn(roles.onAccentSoft, [quiet, accentSoft], TEXT),
  };
};
