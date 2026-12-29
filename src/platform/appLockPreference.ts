import {booleanValue, createMmkvPreference} from './mmkvPreference';

/** "Lock Spent" in Settings: opening the app asks for the phone's own lock (data/appLock). */
export const appLockPreference = createMmkvPreference('appLock', booleanValue, false);

/** The lock went off by itself, because the phone has no screen lock any more, and nobody was told yet. */
export const appLockDroppedPreference = createMmkvPreference('appLockDropped', booleanValue, false);
