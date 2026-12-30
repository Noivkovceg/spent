import {setIconAccent} from '../data/appIcon';
import {accentPreference} from './accentPreference';
import {ownColorsPreference} from './ownColors';
import {nearestAccent} from './ownPalette';

/** Keeps the app's mark outside the app (home-screen icon, money widget, reminders) in the accent colour, or the nearest to one picked by hand; returns the stop function. */
export const startIconAccent = (): (() => void) => {
  const tell = (): void => {
    const own = ownColorsPreference.get().accent;
    setIconAccent(own === undefined ? accentPreference.get() : nearestAccent(own));
  };
  tell();
  const stops = [accentPreference.subscribe(tell), ownColorsPreference.subscribe(tell)];
  return () => stops.forEach(stop => stop());
};
