import type {PaidIn} from './types';

/** Drops the noise a float product carries (0.99 × 19.5 is 19.304999…), so a half rounds as it reads. */
const clean = (value: number): number => Number(value.toPrecision(14));

/** What was handed over, in the user's own currency at its own decimals. */
export const convertPaid = ({amount, rate}: Pick<PaidIn, 'amount' | 'rate'>, decimals: number): number => {
  const scale = 10 ** decimals;
  return Math.round(clean(clean(amount * rate) * scale)) / scale;
};

/** The three stored values as one fact, or null when they do not make one (a row paid in the user's own currency). */
export const paidInOf = (
  currency: string | null | undefined,
  amount: number | null | undefined,
  rate: number | null | undefined,
): PaidIn | null =>
  currency && Number.isFinite(amount) && Number.isFinite(rate) && Number(amount) > 0 && Number(rate) > 0
    ? {currency, amount: Number(amount), rate: Number(rate)}
    : null;

/** The same payment: what a list row compares before it draws again. */
export const samePaidIn = (a: PaidIn | null | undefined, b: PaidIn | null | undefined): boolean =>
  a?.currency === b?.currency && a?.amount === b?.amount && a?.rate === b?.rate;
