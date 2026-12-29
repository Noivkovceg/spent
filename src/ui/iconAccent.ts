import {setIconAccent} from '../data/appIcon';
import {accentPreference} from './accentPreference';

/** Keeps the app's mark outside the app (home-screen icon, money widget, reminders) in the accent colour; returns the stop function. */
export const startIconAccent = (): (() => void) => {
  const tell = (): void => setIconAccent(accentPreference.get());
  tell();
  return accentPreference.subscribe(tell);
};
