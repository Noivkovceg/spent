/**
 * Finding anything by a word: what was bought, what came in, what the time went on, what there is to
 * do. "Taxi" also answers what a word cost and took, this month and the one before.
 */
import {netSpent} from './periodMath';
import {titleKey} from './titleKey';
import type {Period} from './period';

const FOUND_KINDS = ['expense', 'time', 'task', 'income'] as const;
export type FoundKind = (typeof FOUND_KINDS)[number];

/** One thing that can be found. */
export interface SearchRecord {
  kind: FoundKind;
  id: string;
  title: string;
  note: string;
  categoryId: string | null;
  /** The local day it belongs to; '' for a task of any day. */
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
}

/** Words as they are compared: capitals, accents and the dots of "ё" do not count. */
export const plainWords = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** Whether `words` (plain already) hold every word typed. */
export const holdsAll = (words: string, query: string): boolean =>
  plainWords(query)
    .split(/\s+/)
    .every(word => words.includes(word));

/** A record with its words ready, so that a letter typed costs no work twice. */
export interface IndexedRecord {
  record: SearchRecord;
  words: string;
}

/** The records with everything they are found by: title, note, the category's name and a round amount. */
export const indexRecords = (
  records: readonly SearchRecord[],
  categoryName: (categoryId: string | null) => string | undefined,
): IndexedRecord[] =>
  records.map(record => ({
    record,
    words: plainWords(
      [record.title, record.note, categoryName(record.categoryId) ?? '', record.amount ?? ''].join('\n'),
    ),
  }));

export interface FoundGroup {
  kind: FoundKind;
  /** Newest first. */
  items: readonly SearchRecord[];
  /** Σ money, less what came back; 0 for time and tasks. */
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
  const found = index.filter(({words}) => holdsAll(words, query)).map(({record}) => record);
  return FOUND_KINDS.map(kind => groupOf(kind, found.filter(item => item.kind === kind).sort(newestFirst))).filter(
    group => group.items.length > 0,
  );
};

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
    if (record.kind === 'task' || record.day < since || key === '') {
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
