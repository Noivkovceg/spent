import NativeAppIcon from '../native/specs/NativeAppIcon';

/**
 * The only module that talks to the app-icon native module (the layer rules in .dependency-cruiser.cjs).
 * Where there is none (iOS, jest) the icon keeps the colour it came with.
 */
export const setIconAccent = (name: string): void => NativeAppIcon?.setAccent(name);
