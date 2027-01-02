import {booleanValue, createMmkvPreference} from './mmkvPreference';

/**
 * The eye on Money's first card, and Settings → "Hide amounts": every sum on the pages is written as dots,
 * for when somebody else can see the phone. What is being typed, and a report being shared, keep theirs.
 */
export const amountsHiddenPreference = createMmkvPreference('amountsHidden', booleanValue, false);

/** What stands for a figure. */
export const DOTS = '••••';
/** The digits of a written amount with what groups and splits them, in any script. */
const FIGURE = /\p{Nd}(?:[\p{Nd}\p{P}\s]*\p{Nd})?/u;

/** "1,240.50 TMT" as "•••• TMT": which currency stays, how much does not, nor how long the number is. */
export const hideFigure = (amount: string): string => amount.replace(FIGURE, DOTS);

/** Whether an amount was written by `hideFigure`. */
export const isFigureHidden = (amount: string): boolean => amount.includes(DOTS);
