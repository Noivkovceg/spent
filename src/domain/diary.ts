import type {DiaryPhoto, IsoDay} from './types';
import {periodKeyOf} from './period';
import {holdsAll, plainWords} from './search';

export type {DiaryPhoto} from './types';

/**
 * The diary (Spent): thoughts and lists, each on a day. Pure rules; the rows are diaryService's.
 *
 * A list is kept as text, a line for each thing, with "[x] " or "[ ] " before it, so that text turned into
 * a list and back loses nothing, and a backup can be read by a person.
 */

/** What an entry's paper may be; '' is plain. What each looks like is the diary feature's. */
export const DIARY_COLORS = [
  '',
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
  'brown',
] as const;
export type DiaryColor = (typeof DIARY_COLORS)[number];

export interface DiaryItem {
  text: string;
  done: boolean;
}

/** What a picture's file may be called: a name, never a place. PhotoFiles.kt has the same rule. */
export const PHOTO_NAME = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$/;
/** How many an entry may carry. */
export const MAX_PHOTOS = 20;

export interface DiaryEntry {
  id: string;
  userId: string;
  day: IsoDay;
  /** When on that day, in minutes after local midnight; null when it was written about another day. */
  minute: number | null;
  title: string;
  /** Its text; of a list, a line for each thing (itemsOf). */
  body: string;
  isList: boolean;
  color: DiaryColor;
  labels: readonly string[];
  photos: readonly DiaryPhoto[];
  pinned: boolean;
  /** When it was put away; null while it is not. */
  archivedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

const MARK = /^\[( |x)\] ?/;

/** The things on a list, in order. A line with no mark is one still to do. */
export const itemsOf = (body: string): DiaryItem[] =>
  body === '' ? [] : body.split('\n').map(line => ({text: line.replace(MARK, ''), done: MARK.exec(line)?.[1] === 'x'}));

/** A list as it is stored. A thing is one line, whatever was pasted into it. */
export const bodyOf = (items: readonly DiaryItem[]): string =>
  items.map(({text, done}) => `[${done ? 'x' : ' '}] ${text.replace(/\s*\n\s*/g, ' ')}`).join('\n');

/** Text as a list: a thing for each line that says something. */
export const textToList = (text: string): string =>
  bodyOf(
    text
      .split('\n')
      .filter(line => line.trim() !== '')
      .map(line => ({text: line.trim(), done: false})),
  );

/** A list as text, its marks left out. */
export const listToText = (body: string): string =>
  itemsOf(body)
    .map(({text}) => text)
    .join('\n');

type Written = Pick<DiaryEntry, 'title' | 'body' | 'isList'>;

/** The words of an entry, without a list's marks. */
export const wordsOfEntry = ({body, isList}: Pick<DiaryEntry, 'body' | 'isList'>): string =>
  isList ? listToText(body) : body;

/**
 * What an entry is called where there is room for a line: its title, else the first line that says
 * something; '' for pictures with no words (ui/hooks/useEntryName has a name for those).
 */
export const nameOfEntry = (entry: Written): string =>
  entry.title.trim() ||
  (wordsOfEntry(entry)
    .split('\n')
    .map(line => line.trim())
    .find(line => line !== '') ??
    '');

/** Whether there are no words and no picture: such an entry is not kept. */
export const isBlank = (entry: Written & Pick<DiaryEntry, 'photos'>): boolean =>
  nameOfEntry(entry) === '' && entry.photos.length === 0;

/** An entry as another app is given it. */
export const entryAsText = (entry: Written): string => {
  const body = entry.isList
    ? itemsOf(entry.body)
        .map(({text, done}) => `${done ? '☑' : '☐'} ${text}`)
        .join('\n')
    : entry.body;
  return [entry.title, body].filter(part => part.trim() !== '').join('\n\n');
};

/** The longest a label may be. */
export const MAX_LABEL = 40;
/** How many an entry may carry. */
export const MAX_LABELS = 20;

/** A label as it is kept: one line, no spaces round it. */
export const tidyLabel = (label: string): string => label.replace(/\s+/g, ' ').trim().slice(0, MAX_LABEL).trim();

/** Labels with none twice: "Ideas" and "ideas" are one, written as it was first. */
export const tidyLabels = (labels: readonly string[]): string[] => {
  const seen = new Set<string>();
  return labels
    .map(tidyLabel)
    .filter(label => {
      const key = plainWords(label);
      return label === '' || seen.has(key) ? false : seen.add(key) !== undefined;
    })
    .slice(0, MAX_LABELS);
};

export const packLabels = (labels: readonly string[]): string => (labels.length === 0 ? '' : JSON.stringify(labels));

export const unpackLabels = (packed: string): string[] => {
  if (packed === '') {
    return [];
  }
  try {
    const labels: unknown = JSON.parse(packed);
    return Array.isArray(labels) ? labels.filter(label => typeof label === 'string') : [];
  } catch {
    return []; // a damaged cell loses its labels, not the entry
  }
};

export const packPhotos = (photos: readonly DiaryPhoto[]): string =>
  photos.length === 0 ? '' : JSON.stringify(photos.map(({name, width, height}) => ({name, width, height})));

const isPhoto = (value: unknown): value is DiaryPhoto =>
  typeof value === 'object' &&
  value !== null &&
  'name' in value &&
  typeof value.name === 'string' &&
  PHOTO_NAME.test(value.name) &&
  'width' in value &&
  typeof value.width === 'number' &&
  value.width > 0 &&
  'height' in value &&
  typeof value.height === 'number' &&
  value.height > 0;

export const unpackPhotos = (packed: string): DiaryPhoto[] => {
  if (packed === '') {
    return [];
  }
  try {
    const photos: unknown = JSON.parse(packed);
    return Array.isArray(photos) ? photos.filter(isPhoto) : [];
  } catch {
    return []; // as unpackLabels
  }
};

/** The names of every picture a backup's data speaks of: the diary's, and the receipts'. */
export const photoNamesIn = ({
  diaryEntries,
  expenses,
}: {
  diaryEntries: ReadonlyArray<{photos: readonly DiaryPhoto[]}>;
  expenses: ReadonlyArray<{receipts?: readonly DiaryPhoto[]}>;
}): string[] => [
  ...diaryEntries.flatMap(({photos}) => photos.map(({name}) => name)),
  ...expenses.flatMap(({receipts = []}) => receipts.map(({name}) => name)),
];

/** Every label in use, by name. */
export const labelsOf = (entries: ReadonlyArray<Pick<DiaryEntry, 'labels'>>): string[] =>
  tidyLabels(
    entries
      .flatMap(({labels}) => labels)
      .sort((a, b) => a.localeCompare(b))
      .filter((label, i, all) => label !== all[i - 1]),
  ).sort((a, b) => a.localeCompare(b));

/** Which of the entries the page shows. */
export interface DiaryFilter {
  /** The entries put away instead of the others. */
  archived: boolean;
  query: string;
  label: string | null;
  color: DiaryColor | null;
}

export interface DiaryPage {
  pinned: readonly DiaryEntry[];
  /** The rest by month ('YYYY-MM'), the latest first. */
  months: ReadonlyArray<{month: string; entries: readonly DiaryEntry[]}>;
  count: number;
}

/** The latest first: by day, then by the time on it, then by when it was begun. */
export const latestFirst = (a: DiaryEntry, b: DiaryEntry): number =>
  a.day === b.day ? (b.minute ?? -1) - (a.minute ?? -1) || b.createdAt - a.createdAt : a.day < b.day ? 1 : -1;

/** The entries of a page, those pinned before the rest. Looking for words finds what was put away as well. */
export const arrangeDiary = (entries: readonly DiaryEntry[], filter: DiaryFilter): DiaryPage => {
  const label = filter.label === null ? null : plainWords(filter.label);
  const typed = filter.query.trim() !== '';
  const shown = entries
    .filter(
      entry =>
        (typed && !filter.archived ? true : (entry.archivedAt !== null) === filter.archived) &&
        (filter.color === null || entry.color === filter.color) &&
        (label === null || entry.labels.some(own => plainWords(own) === label)) &&
        (!typed || holdsAll(plainWords([entry.title, wordsOfEntry(entry), ...entry.labels].join('\n')), filter.query)),
    )
    .sort(latestFirst);
  const pinned = shown.filter(entry => entry.pinned);
  const months: Array<{month: string; entries: DiaryEntry[]}> = [];
  for (const entry of shown) {
    if (entry.pinned) {
      continue;
    }
    const month = periodKeyOf(entry.day);
    const last = months[months.length - 1];
    if (last?.month === month) {
      last.entries.push(entry);
    } else {
      months.push({month, entries: [entry]});
    }
  }
  return {pinned, months, count: shown.length};
};
