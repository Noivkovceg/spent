import {nanoid} from 'nanoid';
import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';
import {DiaryEntryRow} from '../database/models/DiaryEntryRow';
import {assertUserId} from './assertUserId';
import {assertDay, assertMinute, assertText, named, refuseIf} from './planRules';
import {
  DIARY_COLORS,
  isBlank,
  latestFirst,
  MAX_PHOTOS,
  packLabels,
  packPhotos,
  tidyLabels,
  unpackLabels,
  unpackPhotos,
  type DiaryEntry,
} from '../../domain/diary';
import {MAX_DIARY} from '../../domain/limits';
import {oneOf} from '../../domain/oneOf';
import type {IsoDay} from '../../domain/types';

/** The diary (schema v11): what was written, each entry on a day. */

/** What a page sets. */
export type DiaryFields = Pick<
  DiaryEntry,
  'day' | 'minute' | 'title' | 'body' | 'isList' | 'color' | 'labels' | 'photos' | 'pinned'
>;

const rowsOf = () => database.get<DiaryEntryRow>('diary_entries');

const toDiaryEntry = (row: DiaryEntryRow): DiaryEntry => ({
  id: row.id,
  userId: row.userId,
  day: row.day as IsoDay, // checked by every write below, or by a restore
  minute: row.minute ?? null,
  title: row.title,
  body: row.body,
  isList: row.isList,
  color: oneOf(DIARY_COLORS, row.color),
  labels: unpackLabels(row.labels),
  photos: unpackPhotos(row.photos),
  pinned: row.pinned,
  archivedAt: row.archivedAt ?? null,
  createdAt: row.createdAt.getTime(),
  updatedAt: row.updatedAt.getTime(),
});

const assertFields = (fields: Partial<DiaryFields>): void => {
  assertDay(fields.day);
  assertMinute(fields.minute);
  assertText(fields.title);
  refuseIf((fields.body?.length ?? 0) > MAX_DIARY, 'tooLong');
  refuseIf((fields.photos?.length ?? 0) > MAX_PHOTOS, 'tooLong');
};

/** The fields as a row holds them. */
const columnsOf = ({labels, photos, ...fields}: Partial<DiaryFields>) => ({
  ...named(fields),
  ...(labels === undefined ? {} : {labels: packLabels(tidyLabels(labels))}),
  ...(photos === undefined ? {} : {photos: packPhotos(photos)}),
});

/** Writes an entry. One with no words and no picture is refused: the page leaves it out. Returns its id. */
export const createDiaryEntry = async (
  userId: string,
  fields: Pick<DiaryFields, 'day'> & Partial<DiaryFields>,
): Promise<string> => {
  assertUserId(userId, 'diary entry');
  const whole: DiaryFields = {
    minute: null,
    title: '',
    body: '',
    isList: false,
    color: '',
    labels: [],
    photos: [],
    pinned: false,
    ...named(fields),
    day: fields.day,
  };
  assertFields(whole);
  refuseIf(isBlank(whole), 'noTitle');
  const id = nanoid(24);
  await database.write(async () => {
    await rowsOf().create(entry => {
      entry._raw.id = id;
      entry.userId = userId;
      Object.assign(entry, columnsOf(whole));
      entry.archivedAt = null;
    });
  });
  return id;
};

/** Changes what was written; only what is named. */
export const updateDiaryEntry = async (entryId: string, patch: Partial<DiaryFields>): Promise<void> => {
  assertFields(patch);
  const columns = columnsOf(patch);
  if (Object.keys(columns).length === 0) {
    return;
  }
  await database.write(async () => {
    const entry = await rowsOf().find(entryId);
    await entry.update(row => Object.assign(row, columns));
  });
};

/** Puts an entry away, or back among the others. One that is put away is no longer pinned. */
export const setDiaryArchived = async (entryId: string, at: number | null): Promise<void> => {
  await database.write(async () => {
    const entry = await rowsOf().find(entryId);
    await entry.update(row => {
      row.archivedAt = at;
      if (at !== null) {
        row.pinned = false;
      }
    });
  });
};

export const deleteDiaryEntry = async (entryId: string): Promise<void> => {
  await database.write(async () => {
    const entry = await rowsOf().find(entryId);
    await entry.destroyPermanently();
  });
};

export const getDiaryEntry = async (userId: string, entryId: string): Promise<DiaryEntry | null> => {
  const [entry] = await rowsOf().query(Q.where('id', entryId), Q.where('user_id', userId)).fetch();
  return entry ? toDiaryEntry(entry) : null;
};

/** Every entry, also those put away. */
export const getDiary = async (userId: string): Promise<DiaryEntry[]> =>
  (await rowsOf().query(Q.where('user_id', userId)).fetch()).map(toDiaryEntry);

/** The entries of the days `from` to `to`, in the order they were written. One put away is still of its day. */
export const getDiaryIn = async (userId: string, from: IsoDay, to: IsoDay): Promise<DiaryEntry[]> =>
  (
    await rowsOf()
      .query(Q.where('user_id', userId), Q.where('day', Q.gte(from)), Q.where('day', Q.lte(to)))
      .fetch()
  )
    .map(toDiaryEntry)
    .sort((a, b) => latestFirst(b, a));

/** The files of every picture in the diary: what is backed up, and what is not cleared away. */
export const getDiaryPhotoNames = async (): Promise<string[]> =>
  (
    await rowsOf()
      .query(Q.where('photos', Q.notEq('')))
      .fetch()
  ).flatMap(row => unpackPhotos(row.photos).map(({name}) => name));
