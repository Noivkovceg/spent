import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';
import type {Expense} from '../database/models/Expense';
import type {Income} from '../database/models/Income';
import {formatDate, toDayKey} from '../../domain/dates';
import type {SearchRecord} from '../../domain/search';
import {durationOf} from '../../domain/time';
import {getRefundedAmounts} from './refundService';
import {getTasks} from './taskService';
import {getEntriesIn} from './timeService';

/** The columns a search reads (schema.ts); unsafeFetchRaw itself is typed any[]. */
interface RawMoney {
  id: string;
  title?: string;
  description?: string | null;
  note?: string | null;
  amount: number;
  category_id: string;
  date: string;
  created_at?: number | null;
}

const toMoneyRecord = (kind: 'expense' | 'income', row: RawMoney, refunded: number): SearchRecord => ({
  kind,
  id: row.id,
  title: (kind === 'expense' ? row.title : row.note) ?? '',
  note: row.description ?? '',
  categoryId: row.category_id || null,
  day: toDayKey(row.date),
  order: row.created_at ?? 0,
  amount: row.amount,
  refunded,
});

/**
 * Everything of the user's that can be found by a word. Read once when the search opens (and after a
 * change), not on every letter: SQLite compares only Latin letters without their case, so the words
 * are matched in domain/search instead.
 */
export const getSearchRecords = async (userId: string, now: number = Date.now()): Promise<SearchRecord[]> => {
  const mine = Q.where('user_id', userId);
  const [expenses, incomes, refunded, entries, tasks] = await Promise.all([
    database.get<Expense>('expenses').query(mine).unsafeFetchRaw() as Promise<RawMoney[]>,
    database.get<Income>('incomes').query(mine).unsafeFetchRaw() as Promise<RawMoney[]>,
    getRefundedAmounts(userId),
    getEntriesIn(userId, {start: 0, end: Number.MAX_SAFE_INTEGER}),
    getTasks(userId, 0),
  ]);
  return [
    ...expenses.map(row => toMoneyRecord('expense', row, refunded[row.id] ?? 0)),
    ...incomes.map(row => toMoneyRecord('income', row, 0)),
    ...entries.map((entry): SearchRecord => ({
      kind: 'time',
      id: entry.id,
      title: entry.title,
      note: '',
      categoryId: entry.categoryId,
      day: formatDate(new Date(entry.startAt)),
      order: entry.startAt,
      ms: durationOf(entry, now),
    })),
    ...tasks.map((task): SearchRecord => ({
      kind: 'task',
      id: task.id,
      title: task.title,
      note: task.note,
      categoryId: task.categoryId,
      day: task.doneAt === null ? (task.plannedDay ?? '') : formatDate(new Date(task.doneAt)),
      order: -task.sortOrder,
      done: task.doneAt !== null,
    })),
  ];
};
