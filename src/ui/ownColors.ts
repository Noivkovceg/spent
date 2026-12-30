import {createMmkvPreference} from '../platform/mmkvPreference';
import {StorageService} from '../platform/storage';
import {readHex} from '../domain/colorMath';

/** What can be given any colour (Spent 3.3), in the order the Colours page shows it. */
export const COLOR_SLOTS = ['accent', 'hero', 'page', 'card', 'quiet', 'text'] as const;

export type ColorSlot = (typeof COLOR_SLOTS)[number];

/** All but the accent, which is one for both themes: a page for the day is no page for the night. */
type ThemeSlot = Exclude<ColorSlot, 'accent'>;
export type ThemeOwn = Partial<Record<ThemeSlot, string>>;

/** The colours picked by hand; what is not here is Spent's own, or follows what is. */
export interface OwnColors {
  accent?: string;
  light: ThemeOwn;
  dark: ThemeOwn;
}

export const NO_OWN_COLORS: OwnColors = {light: {}, dark: {}};

/** Whether anything was picked by hand. */
export const hasOwnColors = (own: OwnColors): boolean =>
  own.accent !== undefined || Object.keys(own.light).length + Object.keys(own.dark).length > 0;

/** The colours with one of them changed; `null` gives it back to Spent. */
export const withColor = (
  own: OwnColors,
  theme: 'light' | 'dark',
  slot: ColorSlot,
  color: string | null,
): OwnColors => {
  if (slot === 'accent') {
    const {light, dark} = own;
    return color === null ? {light, dark} : {light, dark, accent: color};
  }
  const rest = {...own[theme]};
  delete rest[slot];
  return {...own, [theme]: color === null ? rest : {...rest, [slot]: color}};
};

const colorIn = (from: unknown, slot: string): string | null => {
  const value: unknown = typeof from === 'object' && from !== null ? Reflect.get(from, slot) : undefined;
  return typeof value === 'string' ? readHex(value) : null;
};

/** What was stored, without anything that is no colour. */
const parsed = (text: string): OwnColors | undefined => {
  try {
    const raw: unknown = JSON.parse(text);
    let own = NO_OWN_COLORS;
    for (const theme of ['light', 'dark'] as const) {
      const part: unknown = typeof raw === 'object' && raw !== null ? Reflect.get(raw, theme) : undefined;
      for (const slot of COLOR_SLOTS) {
        own = withColor(own, theme, slot, colorIn(slot === 'accent' ? raw : part, slot));
      }
    }
    return own;
  } catch {
    return undefined;
  }
};

export const ownColorsPreference = createMmkvPreference<OwnColors>(
  'ownColors',
  {
    read: key => {
      const text = StorageService.getItemSync(key);
      return text ? parsed(text) : undefined;
    },
    write: (key, own) => StorageService.setItemSync(key, JSON.stringify(own)),
  },
  NO_OWN_COLORS,
);
