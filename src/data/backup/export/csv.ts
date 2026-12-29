import type {ExportData} from './validate';
import {compareDateKeys, formatDate, toDayKey} from '../../../domain/dates';
import {MINUTE_MS} from '../../../domain/time';
import {primaryIncomeCategory} from '../../../domain/incomeCategories';

/**
 * CSV export of every money entry, for spreadsheets: expenses, their refunds
 * and incomes, one row each, with a `Type` column (export v5). Amounts stay
 * positive; Type says the direction (R1). This is a one-way convenience
 * format: the JSON envelope remains the ONLY restore format, so this module
 * deliberately does not participate in CURRENT_EXPORT_VERSION / the upgrader
 * contract in format.ts.
 *
 * Spreadsheet-friendliness choices:
 * - RFC 4180 quoting (fields containing comma/quote/newline are quoted,
 *   inner quotes doubled) with CRLF line endings.
 * - A UTF-8 BOM prefix so Excel detects the encoding and renders ₹ and
 *   non-Latin category names instead of mojibake.
 * - Amounts as plain dot-decimal numbers — no symbol, no grouping — so every
 *   spreadsheet parses them as numbers.
 * - An `Account` column (3.0), last so 2.8's columns keep their places, and
 *   only when the user has more than one account: with one, every row would
 *   say the same thing. Names as stored (the default is "Cash" in every language).
 * - `Paid` and `Paid in`: the amount handed over and its currency, only when some entry was made in
 *   another one (v9). `Amount` is always the user's own currency.
 * - What the reader's tier shows, and nothing more (owner decision 4, audit
 *   2026-11-29; ENTITLEMENT §6 "Exports": CSV is a document for people). The
 *   caller says which (`CsvView`): this module is tier-blind data code (L1).
 *   Without Pro there is no Account column, and every money-in row is written
 *   under the one income category Free draws them all under (§4), never under
 *   a hidden one.
 */

const BOM = '﻿';
const CRLF = '\r\n';
// `Type` is appended so spreadsheets built on the 2.7 columns keep working.
const HEADER = ['Date', 'Title', 'Description', 'Category', 'Amount', 'Type'];
const ACCOUNT_HEADER = 'Account';
const PAID_IN_HEADERS = ['Paid', 'Paid in'];

type CsvData = Pick<ExportData, 'expenses' | 'incomes'> & {
  accounts?: ExportData['accounts'];
  categories?: ExportData['categories'];
};

/** What the reader sees: the caller's Pro features `accounts` and `incomeCategories`. */
export interface CsvView {
  accounts: boolean;
  incomeCategories: boolean;
}

/** Free's view: the default, so a caller that does not say shows nothing hidden. */
const FREE_VIEW: CsvView = {accounts: false, incomeCategories: false};

/** The income category Free draws every money-in row under (pro/projection's primary), by name. */
const oneIncomeCategory = (categories: CsvData['categories']): string | null =>
  primaryIncomeCategory(
    (categories ?? [])
      .filter(category => category.kind === 'income')
      .map((category, index) => ({
        name: category.name,
        // A file before v5 orders nothing; its income category is the one there is.
        categoryStatus: category.categoryStatus ?? true,
        sortOrder: category.sortOrder ?? index,
      })),
  )?.name ?? null;

type EntryType = 'expense' | 'refund' | 'income';

interface CsvRow {
  date: string;
  title: string;
  description: string;
  category: string;
  amount: number;
  type: EntryType;
  account: string;
  paidIn?: ExportData['expenses'][number]['paidIn'];
}

/**
 * Neutralises spreadsheet formula injection.
 *
 * Category names, titles and descriptions are free text the user types. A
 * value beginning `=`, `+`, `-`, `@` or a control character is executed as a
 * FORMULA by Excel, Numbers and Google Sheets when the CSV is opened — so an
 * expense titled `=HYPERLINK("http://x","click")` becomes a live link in a
 * file the user may well forward to someone else.
 *
 * Prefixing with an apostrophe is the standard mitigation: spreadsheets treat
 * the rest as literal text and do not display the apostrophe itself. Applied
 * to TEXT columns only — amounts must stay machine-parseable, and a negative
 * amount legitimately starts with `-`.
 */
// Leading spaces (and a zero-width space) too: Sheets and Numbers trim them,
// then evaluate what follows (M33). Full-width ＝＋－＠ are formulas in
// East Asian Excel.
const NEUTRALISE_LEADING = /^[\s\u200B]*[=+\-@\t\r\uFF1D\uFF0B\uFF0D\uFF20]/;

const escapeField = (value: string): string => {
  const guarded = NEUTRALISE_LEADING.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(guarded)) {
    return `"${guarded.replaceAll('"', '""')}"`;
  }
  return guarded;
};

/**
 * A refund carries its expense's title and category (it is money back on
 * that purchase); an income's title is its note, else its category.
 */
const rowsOf = (data: CsvData, defaultAccount: string, oneIncome: string | null): CsvRow[] => [
  ...data.expenses.flatMap(expense => {
    // An omitted account is the default (envelope v5); a refund's omitted account is its expense's (v6).
    const paidFrom = expense.account ?? defaultAccount;
    return [
      {
        date: expense.date,
        title: expense.title,
        description: expense.description ?? '',
        category: expense.category.name,
        amount: expense.amount,
        type: 'expense' as const,
        account: paidFrom,
        paidIn: expense.paidIn,
      },
      ...(expense.refunds ?? []).map(refund => ({
        date: refund.date,
        title: expense.title,
        description: refund.note,
        category: expense.category.name,
        amount: refund.amount,
        type: 'refund' as const,
        account: refund.account ?? paidFrom,
      })),
    ];
  }),
  ...data.incomes.map(income => ({
    date: income.date,
    title: income.note || (oneIncome ?? income.category.name),
    description: '',
    category: oneIncome ?? income.category.name,
    amount: income.amount,
    type: 'income' as const,
    account: income.account ?? defaultAccount,
    paidIn: income.paidIn,
  })),
];

export const entriesToCsv = (data: CsvData, view: CsvView = FREE_VIEW): string => {
  const accounts = data.accounts ?? [];
  const withAccounts = view.accounts && accounts.length > 1;
  // Null with Pro: each row keeps its own category.
  const oneIncome = view.incomeCategories ? null : oneIncomeCategory(data.categories);
  const defaultAccount = accounts.find(account => account.isDefault)?.name ?? '';
  const withPaidIn = [...data.expenses, ...data.incomes].some(entry => entry.paidIn !== undefined);
  const header = [...HEADER, ...(withAccounts ? [ACCOUNT_HEADER] : []), ...(withPaidIn ? PAID_IN_HEADERS : [])];
  const rows = rowsOf(data, defaultAccount, oneIncome)
    // The local day (toDayKey), as every screen shows it; the time part is noise in a spreadsheet.
    .map(row => ({...row, day: toDayKey(row.date)}))
    // Stable sort: same-day rows keep expense, its refunds, then incomes. Code-unit order
    // (compareDateKeys), not localeCompare: no ICU collation per comparison.
    .sort((a, b) => compareDateKeys(a.day, b.day, 1))
    .map(row =>
      [
        escapeField(row.day),
        escapeField(row.title),
        escapeField(row.description),
        escapeField(row.category),
        String(row.amount),
        row.type,
        ...(withAccounts ? [escapeField(row.account)] : []),
        ...(withPaidIn ? [String(row.paidIn?.amount ?? ''), escapeField(row.paidIn?.currency ?? '')] : []),
      ].join(','),
    );

  return BOM + [header.join(','), ...rows].join(CRLF) + CRLF;
};

const TIME_HEADER = ['Date', 'Start', 'End', 'Minutes', 'Title', 'Category'];

/**
 * Every finished stretch of time, one row each, oldest first, under the day it began. A running timer
 * has no end and is left out. A task's time carries the task's words.
 */
export const timeToCsv = ({timeEntries, tasks}: Pick<ExportData, 'timeEntries' | 'tasks'>): string => {
  const taskTitle = new Map(tasks.map(task => [task.ref, task.title]));
  const rows = [...timeEntries]
    .sort((a, b) => a.startAt - b.startAt)
    .flatMap(entry => {
      if (entry.endAt === null) {
        return [];
      }
      return [
        [
          formatDate(new Date(entry.startAt)),
          formatDate(new Date(entry.startAt), 'HH:mm'),
          formatDate(new Date(entry.endAt), 'HH:mm'),
          String(Math.round((entry.endAt - entry.startAt) / MINUTE_MS)),
          escapeField(entry.title || (entry.task === undefined ? '' : (taskTitle.get(entry.task) ?? ''))),
          escapeField(entry.category?.name ?? ''),
        ].join(','),
      ];
    });
  return BOM + [TIME_HEADER.join(','), ...rows].join(CRLF) + CRLF;
};
