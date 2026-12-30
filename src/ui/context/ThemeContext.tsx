import React, {createContext, useContext, useLayoutEffect, useMemo, type ReactNode} from 'react';
import {Appearance, useColorScheme} from 'react-native';
import {createMmkvPreference, oneOf} from '../../platform/mmkvPreference';
import {usePreference} from '../hooks/usePreference';
import {accentPreference} from '../accentPreference';
import {ACCENTS, ACCENT_NAMES, type AccentName, type AccentRoles} from '../accents';
import {hasOwnColors, ownColorsPreference, withColor, type OwnColors} from '../ownColors';
import {ownPalette} from '../ownPalette';

export type ThemeMode = 'light' | 'dark' | 'system';
type ResolvedTheme = 'light' | 'dark';

/**
 * The palette, by role. The hexes are the design's (light and dark chosen
 * by hand, not inverted). Pick a colour by what it means, never by hue: held /
 * money in / Kept is `positive`, below zero / you owe is `owed`, needs-you /
 * over budget is `attention`, a verb that removes data is `danger`. "Chosen",
 * "on" and "do this" are the user's accent (AccentRoles, ui/accents).
 */
interface BaseColors {
  primaryBackground: string;
  primaryText: string;
  secondaryBackground: string;
  secondaryText: string;
  containerColor: string;
  cardBackground: string;
  secondaryContainerColor: string;
  secondaryAccent: string;
  iconContainer: string;
  sameBlack: string;
  sameWhite: string;
  lightAccent: string;
  /** The resting edge of an input, and a switch's off track: 3:1 against page and card (M31). */
  inputBorder: string;
  /** Role: text, glyphs and marks for held money, money in, Kept. */
  positive: string;
  /** Role: a filled positive surface (what is left of a budget, what was kept). */
  positiveFill: string;
  /** Role: the label on a `positiveFill`, 4.5:1 or more. */
  onPositiveFill: string;
  /** Role: below zero, you owe. */
  owed: string;
  /** Role: needs you, over budget, a warning. */
  attention: string;
  /** Role: only verbs that remove data (dialog confirm, delete, remove), as a fill or as text. */
  danger: string;
  /** Role: the label on a `danger` fill, 4.5:1 or more. */
  onDanger: string;
  /** Role: field and load errors. */
  error: string;
  /** Role: the hairline between rows of a grouped list. */
  divider: string;
  /** Role: unselected chips and segments, the sheet close button, the secondary button. */
  controlFill: string;
  /** The chosen part of a switch: it stands above `controlFill`, lighter than it in both themes. */
  controlRaised: string;
  /** Role: a disabled filled button (WCAG-exempt; its label is kept legible, about 4:1). */
  disabledFill: string;
  /** Role: the label on a `disabledFill`. */
  onDisabled: string;
  /** Role: the label on an ink (`primaryText`) or `attention` fill. */
  onInk: string;
  /** Role: the backdrop behind a dialog or sheet (an rgba value, not a hex). */
  scrim: string;
  /** Role: words on the screen's one deep card (`hero`, the user's accent). */
  onHero: string;
  /** Roles: a status as a quiet tint and the words on it (a chip, an icon's tile). */
  positiveSoft: string;
  onPositiveSoft: string;
  owedSoft: string;
  onOwedSoft: string;
  attentionSoft: string;
  onAttentionSoft: string;
  dangerSoft: string;
  onDangerSoft: string;
  /** Roles: a chart's series, always taken in this order (the design's, checked for colour blindness). */
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  chart6: string;
}

export type ThemeColors = BaseColors & AccentRoles;

const LightColors: BaseColors = {
  primaryBackground: '#EEF2EF',
  primaryText: '#0F1A14',
  secondaryBackground: '#E4EAE6',
  secondaryText: '#4B5851',
  containerColor: '#FFFFFF',
  cardBackground: '#F4F7F5',
  secondaryContainerColor: '#E4EAE6',
  iconContainer: '#E4EAE6',
  secondaryAccent: '#E4EAE6',
  sameBlack: '#000000',
  sameWhite: '#FFFFFF',
  lightAccent: '#F4F7F5',
  inputBorder: '#748079',
  positive: '#1B7347',
  positiveFill: '#1F7A4D',
  onPositiveFill: '#FFFFFF',
  positiveSoft: '#DDF0E5',
  onPositiveSoft: '#176540',
  owed: '#A34408',
  owedSoft: '#FCEADD',
  onOwedSoft: '#A34408',
  attention: '#7F5700',
  attentionSoft: '#FCEFCB',
  onAttentionSoft: '#7A5300',
  danger: '#C2302A',
  onDanger: '#FFFFFF',
  dangerSoft: '#FBE4E1',
  onDangerSoft: '#A8241E',
  error: '#C2302A',
  divider: '#E1E7E3',
  controlFill: '#E4EAE6',
  controlRaised: '#FFFFFF',
  disabledFill: '#E4EAE6',
  onDisabled: '#65716A',
  onInk: '#FFFFFF',
  onHero: '#FFFFFF',
  chart1: '#1F7A4D',
  chart2: '#E09A10',
  chart3: '#2F6FC4',
  chart4: '#D6453A',
  chart5: '#7B5CC9',
  chart6: '#1B9AA8',
  scrim: 'rgba(10, 22, 16, 0.36)',
};

const DarkColors: BaseColors = {
  primaryBackground: '#0B0F0D',
  primaryText: '#EDF3EF',
  secondaryBackground: '#252E29',
  secondaryText: '#A9B7AF',
  containerColor: '#161C19',
  cardBackground: '#1C2420',
  secondaryContainerColor: '#252E29',
  iconContainer: '#252E29',
  secondaryAccent: '#252E29',
  sameBlack: '#000000',
  sameWhite: '#FFFFFF',
  lightAccent: '#1C2420',
  inputBorder: '#7A877F',
  positive: '#6BD49B',
  positiveFill: '#58C98C',
  onPositiveFill: '#062314',
  positiveSoft: '#183525',
  onPositiveSoft: '#7ADBA6',
  owed: '#F59A62',
  owedSoft: '#412313',
  onOwedSoft: '#FFB287',
  attention: '#F2C557',
  attentionSoft: '#3A2C0C',
  onAttentionSoft: '#F5CE70',
  danger: '#FF8378',
  onDanger: '#1E0604',
  dangerSoft: '#3D1D1A',
  onDangerSoft: '#FF9A90',
  error: '#FF8378',
  divider: '#28312C',
  controlFill: '#252E29',
  controlRaised: '#3B4740',
  disabledFill: '#252E29',
  onDisabled: '#8E9C94',
  onInk: '#0B0F0D',
  onHero: '#FFFFFF',
  chart1: '#35A96C',
  chart2: '#D08A10',
  chart3: '#4C8FE0',
  chart4: '#E0574B',
  chart5: '#9A80E6',
  chart6: '#1E9AA8',
  scrim: 'rgba(0, 0, 0, 0.56)',
};

const paletteFor = (theme: ResolvedTheme): Record<AccentName, ThemeColors> => {
  const base = theme === 'dark' ? DarkColors : LightColors;
  // Cast: fromEntries widens the keys to string; they are exactly ACCENT_NAMES.
  return Object.fromEntries(ACCENT_NAMES.map(name => [name, {...base, ...ACCENTS[name][theme]}])) as Record<
    AccentName,
    ThemeColors
  >;
};

/** Every palette, built once: a theme's own colours with one accent's roles. */
const PALETTES: Readonly<Record<ResolvedTheme, Readonly<Record<AccentName, ThemeColors>>>> = {
  light: paletteFor('light'),
  dark: paletteFor('dark'),
};

/** The colours of a theme as they are picked: a ready palette, or one made for the colours picked by hand. */
export const paletteOf = (theme: ResolvedTheme, accent: AccentName, own: OwnColors): ThemeColors =>
  hasOwnColors(own)
    ? ownPalette(theme === 'dark' ? DarkColors : LightColors, accent, own, theme)
    : PALETTES[theme][accent];

/** One of the ready accents, in the place of one picked by hand too. */
const setAccent = (accent: AccentName): void => {
  const own = ownColorsPreference.get();
  if (own.accent !== undefined) {
    ownColorsPreference.set(withColor(own, 'light', 'accent', null));
  }
  accentPreference.set(accent);
};

interface ThemeContextType {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  colors: ThemeColors;
  isDark: boolean;
  setThemeMode: (mode: ThemeMode) => void;
  accent: AccentName;
  setAccent: (accent: AccentName) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: ReactNode;
}

const themePreference = createMmkvPreference<ThemeMode>(
  'themePreference',
  oneOf(['light', 'dark', 'system']),
  'system',
);

/** The stored mode, read before React mounts (index.js applies it before the first frame). */
export const storedThemeMode = (): ThemeMode => themePreference.get();

/**
 * Native views (the date picker, the Android nav bar, the quick-add window)
 * follow the in-app theme, not only the OS (X4, D-C). Always the STORED mode:
 * System is 'auto', so the OS is followed again. Passing the resolved theme
 * would feed back through useColorScheme() and pin System to one value.
 */
export const applyNativeColorScheme = (mode: ThemeMode): void =>
  Appearance.setColorScheme(mode === 'system' ? 'auto' : mode);

export const ThemeProvider: React.FC<ThemeProviderProps> = ({children}) => {
  const systemColorScheme = useColorScheme();
  const themeMode = usePreference(themePreference);
  const accent = usePreference(accentPreference);

  const resolvedTheme: ResolvedTheme = useMemo(() => {
    if (themeMode === 'system') {
      return systemColorScheme === 'dark' ? 'dark' : 'light';
    }
    return themeMode;
  }, [themeMode, systemColorScheme]);

  const own = usePreference(ownColorsPreference);
  const colors = useMemo(() => paletteOf(resolvedTheme, accent, own), [resolvedTheme, accent, own]);

  const isDark = resolvedTheme === 'dark';

  useLayoutEffect(() => {
    applyNativeColorScheme(themeMode);
  }, [themeMode]);

  // No Appearance listener needed: useColorScheme() above already re-renders
  // this provider when the system theme changes.

  const setThemeMode = themePreference.set;

  const value = useMemo(
    () => ({
      themeMode,
      resolvedTheme,
      colors,
      isDark,
      setThemeMode,
      accent,
      setAccent,
    }),
    [themeMode, resolvedTheme, colors, isDark, setThemeMode, accent],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export const useThemeColors = (): ThemeColors => {
  const {colors} = useTheme();
  return colors;
};
