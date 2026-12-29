import type {PaidThing, SwapOutcome} from '../../domain/swap';
import {MINUTE_MS} from '../../domain/time';
import {about, easy, type Say} from './findingText';

/** Below this the two take as long: nobody chooses the bus over four minutes. */
const LEAST_DIFFERENCE = 5 * MINUTE_MS;

interface SwapWords {
  /** What one of each costs. */
  each: string;
  /** What it comes to over the month. */
  money: string;
  /** What it does to the time, when both were timed. */
  time: string | null;
}

/** A swap in plain words: the facts, and no advice. */
export const swapWords = (
  from: Pick<PaidThing, 'name' | 'each'>,
  to: Pick<PaidThing, 'name' | 'each'>,
  times: number,
  {kept, longer}: SwapOutcome,
  {t, amount, length}: Say,
): SwapWords => {
  const difference = about(Math.abs(kept));
  const minutes = Math.abs(longer ?? 0);
  const lasts = {to: to.name, each: length(easy(minutes)), all: length(easy(minutes) * times)};
  return {
    each: t('review.swapEach', {
      from: from.name,
      fromEach: amount(about(from.each ?? 0)),
      to: to.name,
      toEach: amount(about(to.each ?? 0)),
    }),
    money:
      difference === 0
        ? t('review.swapNoChange')
        : t(kept > 0 ? 'review.swapKeeps' : 'review.swapCosts', {amount: amount(difference)}),
    time:
      longer === null
        ? null
        : minutes < LEAST_DIFFERENCE
          ? t('review.swapAsLong')
          : t(longer > 0 ? 'review.swapLonger' : 'review.swapShorter', lasts),
  };
};
