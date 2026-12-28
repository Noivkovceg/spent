import {createMmkvPreference, optionalString} from './mmkvPreference';

/** On Today: the first day of the week whose look back was put away; it stays away for that week. */
export const weekLookBackHiddenPreference = createMmkvPreference('weekLookBackHidden', optionalString, null);
