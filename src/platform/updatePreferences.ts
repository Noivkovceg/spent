import {booleanValue, createMmkvPreference, optionalString} from './mmkvPreference';

/** Updates → "Look by itself": once a day when the app is opened. Off until the user turns it on: it uses the internet. */
export const updatesAutoPreference = createMmkvPreference('updatesAuto', booleanValue, false);

/** The day GitHub last answered. */
export const updatesAskedOnPreference = createMmkvPreference('updatesAskedOn', optionalString, null);

/** The newest version GitHub knew then. */
export const updatesFoundPreference = createMmkvPreference('updatesFound', optionalString, null);

/** The version whose card on Today was answered with "Not now". */
export const updatesNotNowPreference = createMmkvPreference('updatesNotNow', optionalString, null);
