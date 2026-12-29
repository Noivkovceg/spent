import {booleanValue, createMmkvPreference, optionalString, wholeNumber} from './mmkvPreference';

/** Today's card about records that are only on this phone (domain/backupReminder): the answers to it. */
export const backupReminderNotNowTimesPreference = createMmkvPreference('backupReminderNotNowTimes', wholeNumber, 0);
export const backupReminderNotNowOnPreference = createMmkvPreference('backupReminderNotNowOn', optionalString, null);

/** There were records enough once: they are not counted again. */
export const backupReminderEnoughPreference = createMmkvPreference('backupReminderEnough', booleanValue, false);
/** The day on which there were still too few: they are counted again the next. */
export const backupReminderFewOnPreference = createMmkvPreference('backupReminderFewOn', optionalString, null);
