/**
 * The accent colours the user can pick (Spent, stage 1). Each is the design's green moved round the
 * colour wheel at the same lightness, so every one reads as well as the green does: worked out in
 * OKLCH and held by `bun run contrast`, which checks all of them in both themes.
 *
 * An accent is only for "this one / do this": the main button, a chosen tab or chip, a switch that
 * is on, the screen's one deep card, a day's spending on the heatmap. What a figure MEANS (money in,
 * owed, over budget) has its own fixed roles in ThemeContext and never follows the accent.
 */
export interface AccentRoles {
  /** The main button, a switch that is on, the running timer; also accent words and glyphs on a page or card. */
  accent: string;
  /** The label on an `accent` fill, 4.5:1 or more. */
  onAccent: string;
  /** A quiet tint: a chosen row, an icon's round tile. */
  accentSoft: string;
  /** Words and glyphs on `accentSoft`, and accent words on a grey fill. */
  onAccentSoft: string;
  /** The one deep card of a screen (white words on it). */
  hero: string;
  /** A line, a track or a quiet button on the deep card. */
  heroRaise: string;
  /** Second words on the deep card. */
  onHeroQuiet: string;
  /** The bright mark on the deep card: a chart's bars, the running time. */
  heroAccent: string;
  /**
   * The Reports heatmap's four levels of a day's spending, least to most (RP4). Solid, not an alpha
   * ramp: each step is 1.5:1 or more from the one before; `primaryText` reads on 1-2, `onAccent` on 3-4.
   */
  heat1: string;
  heat2: string;
  heat3: string;
  heat4: string;
}

/** In the order the picker shows them; the first is the default. */
export const ACCENT_NAMES = ['green', 'teal', 'blue', 'indigo', 'violet', 'pink', 'copper', 'graphite'] as const;

export type AccentName = (typeof ACCENT_NAMES)[number];

export const ACCENTS: Readonly<Record<AccentName, Readonly<Record<'light' | 'dark', AccentRoles>>>> = {
  green: {
    light: {
      accent: '#1F7A4D',
      onAccent: '#FFFFFF',
      accentSoft: '#DDF0E5',
      onAccentSoft: '#176540',
      hero: '#0F3B29',
      heroRaise: '#1B4C38',
      onHeroQuiet: '#B5D4C3',
      heroAccent: '#8EE0B2',
      heat1: '#83CB9F',
      heat2: '#52A576',
      heat3: '#2B8355',
      heat4: '#15623C',
    },
    dark: {
      accent: '#58C98C',
      onAccent: '#062314',
      accentSoft: '#183525',
      onAccentSoft: '#7ADBA6',
      hero: '#13452F',
      heroRaise: '#215B41',
      onHeroQuiet: '#BCDCCB',
      heroAccent: '#8EE0B2',
      heat1: '#145635',
      heat2: '#28744C',
      heat3: '#4E966D',
      heat4: '#7AB893',
    },
  },
  teal: {
    light: {
      accent: '#007479',
      onAccent: '#FFFFFF',
      accentSoft: '#D8F0F1',
      onAccentSoft: '#036266',
      hero: '#033A3C',
      heroRaise: '#014B4F',
      onHeroQuiet: '#ADD4D6',
      heroAccent: '#6EE0E6',
      heat1: '#65CBD0',
      heat2: '#11A5AC',
      heat3: '#098086',
      heat4: '#016064',
    },
    dark: {
      accent: '#0EC7CF',
      onAccent: '#012224',
      accentSoft: '#093537',
      onAccentSoft: '#4BDAE2',
      hero: '#044346',
      heroRaise: '#045A5E',
      onHeroQuiet: '#B5DCDE',
      heroAccent: '#6EE0E6',
      heat1: '#055457',
      heat2: '#067276',
      heat3: '#1F969C',
      heat4: '#60B9BD',
    },
  },
  blue: {
    light: {
      accent: '#2D67B5',
      onAccent: '#FFFFFF',
      accentSoft: '#DFECFE',
      onAccentSoft: '#245596',
      hero: '#183256',
      heroRaise: '#24426B',
      onHeroQuiet: '#B7CDED',
      heroAccent: '#ABCDFE',
      heat1: '#91BEFE',
      heat2: '#5C97E8',
      heat3: '#3A74C2',
      heat4: '#265697',
    },
    dark: {
      accent: '#7AB1FF',
      onAccent: '#091D37',
      accentSoft: '#1A2E4A',
      onAccentSoft: '#9DC6FF',
      hero: '#1C3B65',
      heroRaise: '#2B4F81',
      onHeroQuiet: '#BED5F5',
      heroAccent: '#ABCDFE',
      heat1: '#214B84',
      heat2: '#3567AB',
      heat3: '#568AD1',
      heat4: '#7FADED',
    },
  },
  indigo: {
    light: {
      accent: '#555CB8',
      onAccent: '#FFFFFF',
      accentSoft: '#E5E9FE',
      onAccentSoft: '#464B99',
      hero: '#292D58',
      heroRaise: '#373C6D',
      onHeroQuiet: '#C2C9EE',
      heroAccent: '#BDC7FF',
      heat1: '#ACB8FF',
      heat2: '#838DEE',
      heat3: '#626BC7',
      heat4: '#484E9C',
    },
    dark: {
      accent: '#9BA7FE',
      onAccent: '#161938',
      accentSoft: '#272B4C',
      onAccentSoft: '#B4BEFF',
      hero: '#303566',
      heroRaise: '#424883',
      onHeroQuiet: '#CAD1F7',
      heroAccent: '#BDC7FF',
      heat1: '#3F4588',
      heat2: '#575FB0',
      heat3: '#7782D6',
      heat4: '#9AA6F2',
    },
  },
  violet: {
    light: {
      accent: '#7551AA',
      onAccent: '#FFFFFF',
      accentSoft: '#EDE6FD',
      onAccentSoft: '#60438D',
      hero: '#382851',
      heroRaise: '#483765',
      onHeroQuiet: '#D0C4E8',
      heroAccent: '#D4BEFF',
      heat1: '#CBAEFE',
      heat2: '#A784E0',
      heat3: '#8462BB',
      heat4: '#644790',
    },
    dark: {
      accent: '#BE98FE',
      onAccent: '#211533',
      accentSoft: '#332746',
      onAccentSoft: '#CEB4FE',
      hero: '#422F5F',
      heroRaise: '#57417A',
      onHeroQuiet: '#D8CCF1',
      heroAccent: '#D4BEFF',
      heat1: '#573E7F',
      heat2: '#7557A5',
      heat3: '#9779CA',
      heat4: '#B89FE7',
    },
  },
  pink: {
    light: {
      accent: '#A23E70',
      onAccent: '#FFFFFF',
      accentSoft: '#FDE2ED',
      onAccentSoft: '#86325D',
      hero: '#4E2036',
      heroRaise: '#622D46',
      onHeroQuiet: '#E8BECF',
      heroAccent: '#FFB0D2',
      heat1: '#FE9FC9',
      heat2: '#DC73A4',
      heat3: '#B65082',
      heat4: '#8C3861',
    },
    dark: {
      accent: '#FF7CBB',
      onAccent: '#310F20',
      accentSoft: '#442031',
      onAccentSoft: '#FEA3CB',
      hero: '#5B253F',
      heroRaise: '#753554',
      onHeroQuiet: '#F0C5D7',
      heroAccent: '#FFB0D2',
      heat1: '#7B3155',
      heat2: '#A04872',
      heat3: '#C76A95',
      heat4: '#E592B7',
    },
  },
  copper: {
    light: {
      accent: '#9C5024',
      onAccent: '#FFFFFF',
      accentSoft: '#FAE6DC',
      onAccentSoft: '#81421D',
      hero: '#4B2714',
      heroRaise: '#5E3620',
      onHeroQuiet: '#E4C4B4',
      heroAccent: '#FFB995',
      heat1: '#F4AB85',
      heat2: '#D28157',
      heat3: '#AC5F34',
      heat4: '#844520',
    },
    dark: {
      accent: '#F89159',
      onAccent: '#2E1507',
      accentSoft: '#422618',
      onAccentSoft: '#FFAD83',
      hero: '#572E18',
      heroRaise: '#714026',
      onHeroQuiet: '#ECCBBB',
      heroAccent: '#FFB995',
      heat1: '#743C1D',
      heat2: '#985530',
      heat3: '#BD7751',
      heat4: '#DD9C7C',
    },
  },
  graphite: {
    light: {
      accent: '#616A65',
      onAccent: '#FFFFFF',
      accentSoft: '#E9EBEA',
      onAccentSoft: '#505853',
      hero: '#2F3331',
      heroRaise: '#3E4340',
      onHeroQuiet: '#C9CCCA',
      heroAccent: '#C4CEC8',
      heat1: '#B5BEB9',
      heat2: '#8E9892',
      heat3: '#6D7670',
      heat4: '#505853',
    },
    dark: {
      accent: '#A7B3AC',
      onAccent: '#1B1E1C',
      accentSoft: '#2C2F2D',
      onAccentSoft: '#BCC6C0',
      hero: '#373C39',
      heroRaise: '#4A504D',
      onHeroQuiet: '#D0D4D2',
      heroAccent: '#C4CEC8',
      heat1: '#464D49',
      heat2: '#606864',
      heat3: '#818A85',
      heat4: '#A5ADA8',
    },
  },
};
