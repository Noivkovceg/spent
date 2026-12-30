import {booleanValue, createMmkvPreference} from '../platform/mmkvPreference';

/** Whether a page was ever turned with a swipe: the line that says it can be is then not needed. */
export const turnedPagePreference = createMmkvPreference<boolean>('turnedPage', booleanValue, false);
