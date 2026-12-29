import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';
import type {Expense} from '../database/models/Expense';
import type {Income} from '../database/models/Income';
import {paidInOf} from '../../domain/paidIn';
import {compareDateKeys} from '../../domain/dates';
import type {PaidIn} from '../../domain/types';

/** The paid-in columns of an expense or an income (schema v9), as SQLite holds them. */
export interface RawPaidIn {
  paid_currency?: string | null;
  paid_amount?: number | null;
  paid_rate?: number | null;
}

export const paidInOfRow = (row: RawPaidIn): PaidIn | null =>
  paidInOf(row.paid_currency, row.paid_amount, row.paid_rate);

/** Writes what was handed over on a new or changed row; null: it was the user's own currency. */
export const setPaidIn = (row: Expense | Income, paidIn: PaidIn | null): void => {
  // Checked again here: a half-known payment is stored as none.
  const known = paidIn && paidInOf(paidIn.currency, paidIn.amount, paidIn.rate);
  row.paidCurrency = known ? known.currency : null;
  row.paidAmount = known ? known.amount : null;
  row.paidRate = known ? known.rate : null;
};

/** A currency the user has paid or been paid in, and the rate they last gave it. */
export type UsedCurrency = Pick<PaidIn, 'currency' | 'rate'>;

/**
 * The currencies the user has used besides their own, the last used first, each with the rate they
 * gave it then. Read from the entries themselves, so a restored backup remembers them too.
 */
export const getUsedCurrencies = async (userId: string): Promise<UsedCurrency[]> => {
  const mine = [Q.where('user_id', userId), Q.where('paid_currency', Q.notEq(null))];
  // unsafeFetchRaw is typed any[]; the columns are v9Tables.ts's, on both tables.
  const [spent, received]: Array<Array<RawPaidIn & {date: string; created_at: number}>> = await Promise.all([
    database
      .get<Expense>('expenses')
      .query(...mine)
      .unsafeFetchRaw(),
    database
      .get<Income>('incomes')
      .query(...mine)
      .unsafeFetchRaw(),
  ]);
  const used = new Map<string, UsedCurrency>();
  for (const row of [...(spent ?? []), ...(received ?? [])].sort(
    // The newest day first; within a day, the one entered last.
    (a, b) => compareDateKeys(a.date.slice(0, 10), b.date.slice(0, 10), -1) || b.created_at - a.created_at,
  )) {
    const paid = paidInOfRow(row);
    if (paid && !used.has(paid.currency)) {
      used.set(paid.currency, {currency: paid.currency, rate: paid.rate});
    }
  }
  return [...used.values()];
};
