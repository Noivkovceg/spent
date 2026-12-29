/**
 * Schema v9 (Spent): what was handed over when it was not the user's own currency. `amount` stays in
 * the user's currency, so every total, budget and report reads what it always read; these three say
 * where that figure came from. All null on a row paid in the user's own currency.
 */
export const PAID_IN_COLUMNS = [
  // ISO 4217 code: 'USD'.
  {name: 'paid_currency', type: 'string', isOptional: true},
  {name: 'paid_amount', type: 'number', isOptional: true},
  // What one of it was worth in the user's currency, as they typed it.
  {name: 'paid_rate', type: 'number', isOptional: true},
] as const;
