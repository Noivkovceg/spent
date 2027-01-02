import {booleanValue, createMmkvPreference, oneOf, wholeNumber} from './mmkvPreference';

/** Settings → "Show the running timer": a quiet notification that counts, with Stop on it. */
export const timerNoticePreference = createMmkvPreference('timerNotice', booleanValue, true);

/** Settings → "Tell me when the planned time is up": of a task whose timer runs. */
export const timerDuePreference = createMmkvPreference('timerDue', booleanValue, true);

/** Settings → "Ask if it still goes on": after how many hours; 0 for never. */
export const timerAskHoursPreference = createMmkvPreference('timerAskHours', wholeNumber, 3);

/** What becomes of the time since the stop when something is continued: asked each time, left out, or counted. */
export const GO_ON_CHOICES = ['ask', 'fresh', 'count'] as const;
export type GoOnChoice = (typeof GO_ON_CHOICES)[number];

/** Settings → "When I continue something". */
export const timerGoOnPreference = createMmkvPreference<GoOnChoice>('timerGoOn', oneOf(GO_ON_CHOICES), 'ask');

/** Whether the phone was already asked to show the running timer: once, at the first start. */
export const timerNoticeAskedPreference = createMmkvPreference('timerNoticeAsked', booleanValue, false);
