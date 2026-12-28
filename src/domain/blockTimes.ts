import {momentOfMinute, type PlacedBlock} from './blocks';
import {shiftIsoDay} from './dates';
import {HOUR_MS} from './time';
import type {IsoDay} from './types';

/**
 * A block's times typed as two clock times. Nobody picks a day as well: "slept from half past midnight"
 * is the night after `day`, "woke at seven" the morning after that.
 */

/** Further than this from the time it was planned for, a clock time is meant for the night beside `day`. */
const OTHER_NIGHT = 16 * HOUR_MS;

/**
 * The moment the clock shows `minute` on `day`; on the day after or before it when that is what a start
 * planned for `near` must mean: half past midnight for a night planned from eleven.
 */
export const startNear = (day: IsoDay, minute: number, near: number): number => {
  const own = momentOfMinute(day, minute);
  return Math.abs(own - near) <= OTHER_NIGHT ? own : momentOfMinute(shiftIsoDay(day, own < near ? 1 : -1), minute);
};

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
