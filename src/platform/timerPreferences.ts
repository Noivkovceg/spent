import {booleanValue, createMmkvPreference, wholeNumber} from './mmkvPreference';

/** Settings → "Show the running timer": a quiet notification that counts, with Stop on it. */
export const timerNoticePreference = createMmkvPreference('timerNotice', booleanValue, true);

/** Settings → "Tell me when the planned time is up": of a task whose timer runs. */
export const timerDuePreference = createMmkvPreference('timerDue', booleanValue, true);

/** Settings → "Ask if it still goes on": after how many hours; 0 for never. */
export const timerAskHoursPreference = createMmkvPreference('timerAskHours', wholeNumber, 3);

/** Whether the phone was already asked to show the running timer: once, at the first start. */
export const timerNoticeAskedPreference = createMmkvPreference('timerNoticeAsked', booleanValue, false);
