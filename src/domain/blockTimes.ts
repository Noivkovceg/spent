import {momentOfMinute, type PlacedBlock} from './blocks';
import {shiftIsoDay} from './dates';
import type {IsoDay} from './types';

/**
 * A block's times typed as two clock times. Nobody picks a day as well: "slept from half past midnight"
 * is the night after `day`, "woke at seven" the morning after that.
 */

/** The moment nearest to `near` at which the clock shows `minute`, on `day` or the day before or after. */
export const startNear = (day: IsoDay, minute: number, near: number): number =>
  [-1, 0, 1]
    .map(delta => momentOfMinute(shiftIsoDay(day, delta), minute))
    .reduce((best, moment) => (Math.abs(moment - near) < Math.abs(best - near) ? moment : best));

/** The first moment after `startAt` at which the clock shows `minute`: at most a day later. */
export const endAfter = (startAt: number, minute: number): number => {
  const on = (days: number): number => {
    const at = new Date(startAt);
    // By the calendar, not by 24 hours: the night the clocks change is longer or shorter.
    at.setDate(at.getDate() + days);
    return at.setHours(0, minute, 0, 0);
  };
  return on(0) > startAt ? on(0) : on(1);
};

/** What the Today page says about the blocks at a moment. */
export interface BlocksNow {
  /** The one that holds. */
  now: PlacedBlock | null;
  /** The next one to begin. One going on again after a break in it is not a beginning. */
  next: PlacedBlock | null;
}

export const blocksNow = (placed: readonly PlacedBlock[], moment: number): BlocksNow => ({
  now: placed.find(block => block.start <= moment && moment < block.end) ?? null,
  next: placed.find(block => block.start > moment && block.start === block.wholeStart) ?? null,
});
