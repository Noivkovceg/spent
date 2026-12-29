/** What was handed over in another currency, and what it comes to in the user's own (schema v9). */
import {convertPaid, paidInOf, samePaidIn} from '../../../src/domain/paidIn';

describe('convertPaid', () => {
  it('multiplies by the rate and rounds at the own currency’s decimals', () => {
    expect(convertPaid({amount: 20, rate: 19.5}, 2)).toBe(390);
    expect(convertPaid({amount: 12.34, rate: 3.51}, 2)).toBe(43.31);
    expect(convertPaid({amount: 12.34, rate: 151.2}, 0)).toBe(1866);
    expect(convertPaid({amount: 1500, rate: 0.0385}, 2)).toBe(57.75);
  });

  it('rounds a half up as it reads, not as the float product falls', () => {
    // 0.99 × 19.5 = 19.305 on paper and 19.304999… in floats; 1.005 × 1 likewise.
    expect(convertPaid({amount: 0.99, rate: 19.5}, 2)).toBe(19.31);
    expect(convertPaid({amount: 1.005, rate: 1}, 2)).toBe(1.01);
  });
});

describe('paidInOf', () => {
  it('is a payment only when all three are known', () => {
    expect(paidInOf('USD', 20, 19.5)).toEqual({currency: 'USD', amount: 20, rate: 19.5});
    expect(paidInOf('', 20, 19.5)).toBeNull();
    expect(paidInOf(null, null, null)).toBeNull();
    expect(paidInOf('USD', 20, 0)).toBeNull();
    expect(paidInOf('USD', Number.NaN, 19.5)).toBeNull();
    expect(paidInOf('USD', -5, 19.5)).toBeNull();
  });
});

it('samePaidIn reads none and null alike, and sees each part change', () => {
  const paid = {currency: 'USD', amount: 20, rate: 19.5};
  expect(samePaidIn(null, undefined)).toBe(true);
  expect(samePaidIn(paid, {...paid})).toBe(true);
  expect(samePaidIn(paid, null)).toBe(false);
  expect(samePaidIn(paid, {...paid, amount: 21})).toBe(false);
  expect(samePaidIn(paid, {...paid, rate: 20})).toBe(false);
  expect(samePaidIn(paid, {...paid, currency: 'EUR'})).toBe(false);
});
