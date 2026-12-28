import {createMmkvPreference, optionalString} from './mmkvPreference';

/** On Habits: which habit was turned down for which quiet time (domain/quietTimes writes and reads it). */
export const quietTimesDismissedPreference = createMmkvPreference('quietTimesDismissed', optionalString, null);
