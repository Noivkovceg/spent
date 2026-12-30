import {useDeferredValue, useMemo, useState} from 'react';
import {hexToHsv, hsvToHex, luminance, readHex, type Hsv} from '../../../domain/colorMath';
import type {AccentName} from '../../../ui/accents';
import {paletteOf, useTheme} from '../../../ui/context/ThemeContext';
import {usePreference} from '../../../ui/hooks/usePreference';
import {
  hasOwnColors,
  NO_OWN_COLORS,
  ownColorsPreference,
  withColor,
  type ColorSlot,
  type OwnColors,
} from '../../../ui/ownColors';
import {RANGES, SLOT_TOKENS} from '../colorRange';

/** A difference in light that can be seen between what was picked and what is shown. */
const SEEN = 0.015;

/**
 * Settings → Colours: which colour is being picked, and the app in it. While a finger moves only the small
 * picture is drawn anew; the app itself takes the colour when the finger is lifted.
 */
export const useColorPage = () => {
  const {resolvedTheme: theme, accent, setAccent} = useTheme();
  const own = usePreference(ownColorsPreference);
  const [slot, setSlot] = useState<ColorSlot>('accent');
  /** As it was picked: it may be shown a little lighter or darker, and grey keeps no hue. */
  const [picked, setPicked] = useState<{theme: string; hsv: Hsv} | null>(null);
  /** What "back to Spent's own" took away, until something else is picked. */
  const [before, setBefore] = useState<OwnColors | null>(null);

  const hsv = picked?.theme === theme ? picked.hsv : null;
  const hex = hsv === null ? null : hsvToHex(hsv);
  const draft = useDeferredValue(hex);
  const preview = useMemo(
    () => paletteOf(theme, accent, draft === null ? own : withColor(own, theme, slot, draft)),
    [theme, accent, own, slot, draft],
  );
  const shown = preview[SLOT_TOKENS[slot]];
  const moved = draft === null ? 0 : luminance(shown) - luminance(draft);

  const keep = (next: OwnColors) => {
    setBefore(null);
    ownColorsPreference.set(next);
  };
  return {
    theme,
    slot,
    choose: (next: ColorSlot) => {
      setPicked(null);
      setSlot(next);
    },
    range: RANGES[theme][slot],
    hsv: hsv ?? hexToHsv(shown),
    /** Its code: as picked, or as shown when it was not picked now. */
    hex: hex ?? shown,
    preview,
    nudged: Math.abs(moved) < SEEN ? null : moved > 0 ? ('lighter' as const) : ('darker' as const),
    drag: (next: Hsv) => setPicked({theme, hsv: next}),
    drop: (next: Hsv) => {
      setPicked({theme, hsv: next});
      keep(withColor(own, theme, slot, hsvToHex(next)));
    },
    /** False for what is no colour's code. */
    type: (typed: string): boolean => {
      const read = readHex(typed);
      if (read !== null) {
        setPicked({theme, hsv: hexToHsv(read)});
        keep(withColor(own, theme, slot, read));
      }
      return read !== null;
    },
    /** The ready accent that is on; null when the accent was picked by hand. */
    ready: own.accent === undefined ? accent : null,
    pickReady: (name: AccentName) => {
      setPicked(null);
      setBefore(null);
      setAccent(name);
    },
    isOwn: slot === 'accent' ? own.accent !== undefined : own[theme][slot] !== undefined,
    giveBack: () => {
      setPicked(null);
      keep(withColor(own, theme, slot, null));
    },
    anyOwn: hasOwnColors(own),
    giveAllBack: () => {
      setPicked(null);
      setBefore(own);
      ownColorsPreference.set(NO_OWN_COLORS);
    },
    undo:
      before === null
        ? null
        : () => {
            setPicked(null);
            keep(before);
          },
  };
};
