import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';
import type {Expense} from '../database/models/Expense';
import type {Income} from '../database/models/Income';
import {formatDate, toDayKey} from '../../domain/dates';
import type {SearchRecord} from '../../domain/search';
import {durationOf} from '../../domain/time';
import {nameOfEntry, wordsOfEntry} from '../../domain/diary';
import type {IsoDay} from '../../domain/types';
import {getBlockRules, getBlocks} from './blockService';
import {getDiary} from './diaryService';
import {getHabitEntries, getHabits} from './habitService';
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

/** Every day anything can be on. */
const EVER: readonly [IsoDay, IsoDay] = ['1900-01-02', '9999-12-30'];

/**
 * Everything of the user's that can be found by a word. Read once when the search opens (and after a
 * change), not on every letter: SQLite compares only Latin letters without their case, so the words
 * are matched in domain/search instead.
 */
export const getSearchRecords = async (userId: string, now: number = Date.now()): Promise<SearchRecord[]> => {
  const mine = Q.where('user_id', userId);
  const [expenses, incomes, refunded, entries, tasks, rules, blocks, diary, habits, habitDays] = await Promise.all([
    database.get<Expense>('expenses').query(mine).unsafeFetchRaw() as Promise<RawMoney[]>,
    database.get<Income>('incomes').query(mine).unsafeFetchRaw() as Promise<RawMoney[]>,
    getRefundedAmounts(userId),
    getEntriesIn(userId, {start: 0, end: Number.MAX_SAFE_INTEGER}),
    getTasks(userId, 0),
    getBlockRules(userId),
    getBlocks(userId, ...EVER),
    getDiary(userId),
    getHabits(userId, true),
    getHabitEntries(userId, ...EVER),
  ]);
  const habitTitles = new Map(habits.map(({id, title}) => [id, title]));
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
    ...rules
      // One that has ended still stands on the days behind it, but there is nothing more to open.
      .filter(({untilDay}) => untilDay === null)
      .map((rule): SearchRecord => ({
        kind: 'event',
        id: rule.id,
        opens: rule.id,
        title: rule.title,
        note: '',
        categoryId: rule.categoryId,
        day: '',
        order: -rule.startMinute,
      })),
    ...blocks
      .filter(({skipped}) => !skipped)
      .map((block): SearchRecord => ({
        kind: 'event',
        id: block.id,
        title: block.title,
        note: '',
        categoryId: block.categoryId,
        day: block.day,
        order: block.startAt,
      })),
    ...diary.map((entry): SearchRecord => ({
      kind: 'diary',
      id: entry.id,
      title: nameOfEntry(entry),
      note: [wordsOfEntry(entry), ...entry.labels].join('\n'),
      categoryId: null,
      day: entry.day,
      order: entry.minute ?? -1,
      photos: entry.photos.length,
    })),
    ...habits.map((habit): SearchRecord => ({
      kind: 'habit',
      id: habit.id,
      title: habit.title,
      note: [habit.question, habit.note].filter(Boolean).join('\n'),
      categoryId: habit.categoryId,
      day: '',
      order: -habit.sortOrder,
    })),
    // A day of a habit is found by the note made on it.
    ...habitDays
      .filter(({note}) => note !== '')
      .map((entry): SearchRecord => ({
        kind: 'habit',
        id: entry.id,
        opens: entry.habitId,
        title: habitTitles.get(entry.habitId) ?? '',
        note: entry.note,
        categoryId: null,
        day: entry.day,
        order: 0,
      })),
  ];
};
