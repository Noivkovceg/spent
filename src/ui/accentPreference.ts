import {createMmkvPreference, oneOf} from '../platform/mmkvPreference';
import {ACCENT_NAMES, type AccentName} from './accents';

/** The accent colour the user picked: the app's, and the timer widget's. */
export const accentPreference = createMmkvPreference<AccentName>(
  'accentPreference',
  oneOf(ACCENT_NAMES),
  ACCENT_NAMES[0],
);
