/**
 * Finding anything by a word: what was bought, what came in, what the time went on, what there is to
 * do, what stood on the calendar, what was written in the diary, the habits. "Taxi" also answers what a
 * word cost and took, this month and the one before.
 */
import {netSpent} from './periodMath';
import {titleKey} from './titleKey';
import type {Period} from './period';

const FOUND_KINDS = ['expense', 'time', 'task', 'event', 'diary', 'habit', 'income'] as const;
export type FoundKind = (typeof FOUND_KINDS)[number];

/** One thing that can be found. */
export interface SearchRecord {
  kind: FoundKind;
  id: string;
  /** What its page is opened by, when that is not the thing itself: the habit of a day's note, the line of the schedule. */
  opens?: string;
  title: string;
  note: string;
  categoryId: string | null;
  /** The local day it belongs to; '' for a task of any day, a habit and a line of the weekly schedule. */
  day: string;
  /** Orders what shares a day: later things first. */
  order: number;
  /** Money: an expense or money in, before anything came back. */
  amount?: number;
  /** What came back on an expense. */
  refunded?: number;
  /** How long, in ms: a stretch of time. */
  ms?: number;
  /** A task that is ticked off. */
  done?: boolean;
  /** How many photos an entry of the diary has: one with no words is called after them. */
  photos?: number;
}

/** Words as they are compared: capitals, accents and the dots of "ё" do not count. */
export const plainWords = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const wordsIn = (query: string): string[] => plainWords(query).trim().split(/\s+/);

/** Whether `words` (plain already) hold every word typed. */
export const holdsAll = (words: string, query: string): boolean => wordsIn(query).every(word => words.includes(word));

/** This many letters name a month whose name they begin: "sept", "нояб". */
const MONTH_BEGINS = 4;
const isMonth = (months: readonly string[], word: string): boolean =>
  months.some(month => month === word || (word.length >= MONTH_BEGINS && month.startsWith(word)));

/** A record with its words ready, so that a letter typed costs no work twice. */
export interface IndexedRecord {
  record: SearchRecord;
  words: string;
  /** The names of the month of its day. */
  months: readonly string[];
}

/** Whether a record is what was typed: its words, its month, and beside a month also the day of it or the year. */
const isFound = ({record, words, months}: IndexedRecord, typed: readonly string[]): boolean => {
  const dated = typed.some(word => isMonth(months, word));
  const [year = '', , day = ''] = record.day.split('-');
  return typed.every(
    word => words.includes(word) || isMonth(months, word) || (dated && (word === year || word === String(Number(day)))),
  );
};

/** The records with everything they are found by: title, note, the category's name, a round amount and the month. */
export const indexRecords = (
  records: readonly SearchRecord[],
  categoryName: (categoryId: string | null) => string | undefined,
  /** What the month of a day is called, in full and in short. */
  monthNames: (day: string) => readonly string[] = () => [],
): IndexedRecord[] =>
  records.map(record => ({
    record,
    months: record.day === '' ? [] : monthNames(record.day).map(plainWords),
    words: plainWords(
      [record.title, record.note, categoryName(record.categoryId) ?? '', record.amount ?? ''].join('\n'),
    ),
  }));

export interface FoundGroup {
  kind: FoundKind;
  /** Newest first. */
  items: readonly SearchRecord[];
  /** Σ money, less what came back; 0 for what costs nothing. */
  amount: number;
  /** Σ time, in ms. */
  ms: number;
}

const groupOf = (kind: FoundKind, items: readonly SearchRecord[]): FoundGroup => ({
  kind,
  items,
  amount: netSpent(
    items.map(item => ({amount: item.amount ?? 0})),
    items.map(item => ({amount: item.refunded ?? 0})),
  ),
  ms: items.reduce((sum, item) => sum + (item.ms ?? 0), 0),
});

/** What is still to do before what is done, then the newest. */
const newestFirst = (a: SearchRecord, b: SearchRecord): number =>
  Number(a.done ?? false) - Number(b.done ?? false) || (a.day === b.day ? b.order - a.order : a.day < b.day ? 1 : -1);

/** Everything that holds every word typed, by kind; kinds with nothing are left out. */
export const findIn = (index: readonly IndexedRecord[], query: string): FoundGroup[] => {
  if (query.trim() === '') {
    return [];
  }
  const typed = wordsIn(query);
  const found = index.filter(entry => isFound(entry, typed)).map(({record}) => record);
  return FOUND_KINDS.map(kind => groupOf(kind, found.filter(item => item.kind === kind).sort(newestFirst))).filter(
    group => group.items.length > 0,
  );
};

/** Whether a kind comes to a figure: money, or time. The others are only counted. */
export const hasFigure = (kind: FoundKind): boolean => kind === 'expense' || kind === 'income' || kind === 'time';

/** The part of a group inside a period: what "taxi" came to this month. */
export const partIn = (group: FoundGroup, period: Period): FoundGroup =>
  groupOf(
    group.kind,
    group.items.filter(({day}) => day >= period.start && day < period.next),
  );

/** The titles written most often since `since`, to search with one tap; the oftenest first. */
export const oftenWritten = (records: readonly SearchRecord[], since: string, limit: number): string[] => {
  const byKey = new Map<string, {title: string; times: number}>();
  for (const record of [...records].sort(newestFirst)) {
    const key = titleKey(record.title);
    if (!hasFigure(record.kind) || record.day < since || key === '') {
      continue;
    }
    const known = byKey.get(key);
    if (known) {
      known.times += 1;
    } else {
      byKey.set(key, {title: record.title.trim(), times: 1});
    }
  }
  return [...byKey.values()]
    .filter(({times}) => times > 1)
    .sort((a, b) => b.times - a.times)
    .slice(0, limit)
    .map(({title}) => title);
};

/** What of a text is shown with a found entry: about `length` letters around the first word typed, or its beginning. */
export const excerptOf = (text: string, query: string, length: number): string => {
  const line = [...text.replace(/\s+/g, ' ').trim()];
  if (line.length <= length) {
    return line.join('');
  }
  // Letter by letter, so that a place in the plain words is a place in the text.
  const plain = line.map(letter => plainWords(letter).slice(0, 1) || ' ').join('');
  const at = wordsIn(query)
    .map(word => plain.indexOf(word))
    .find(place => place >= 0);
  const begin = at === undefined ? 0 : Math.max(0, Math.min(at - Math.floor(length / 3), line.length - length));
  // From the start of a word, not from its middle.
  const from = begin === 0 ? 0 : plain.indexOf(' ', begin - 1) + 1;
  const shown = line
    .slice(from, from + length)
    .join('')
    .trim();
  return `${from > 0 ? '…' : ''}${shown}${from + length < line.length ? '…' : ''}`;
};
