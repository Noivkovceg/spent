import {booleanValue, createMmkvPreference} from './mmkvPreference';

/** Whether the apps in use stand beside the day on Calendar and in Stats: one press of "Apps" turns it over. */
export const appUseShownPreference = createMmkvPreference('appUseShown', booleanValue, true);
