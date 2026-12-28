import {booleanValue, createMmkvPreference} from './mmkvPreference';

/** Today's "Getting started" card: put away by hand, or for good once everything on it was done. */
export const gettingStartedHiddenPreference = createMmkvPreference('gettingStartedHidden', booleanValue, false);
