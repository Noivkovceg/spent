/** The diary's rows (Spent, schema v11), on a real (LokiJS) database. */
import {
  createDiaryEntry,
  deleteDiaryEntry,
  getDiary,
  getDiaryEntry,
  getDiaryIn,
  getDiaryPhotoNames,
  setDiaryArchived,
  updateDiaryEntry,
} from '../../../../src/data/services/diaryService';
import {MAX_PHOTOS} from '../../../../src/domain/diary';
import {MAX_DIARY, MAX_TEXT} from '../../../../src/domain/limits';
import type {IsoDay} from '../../../../src/domain/types';
import {seedAccounts} from '../../../harness/accountsSeed';
import {photoName} from '../../../harness/diaryEntry';

const photo = (figure: number) => ({name: photoName(figure), width: 1600, height: 1200});
let userId: string;
beforeEach(async () => {
  ({userId} = await seedAccounts());
});
const write = (over: Partial<Parameters<typeof createDiaryEntry>[1]> = {}) =>
  createDiaryEntry(userId, {day: '2026-11-05', body: 'Rain all day.', ...over});

it('keeps what was written, and says plainly what was not', async () => {
  const plain = await write();
  expect(await getDiaryEntry(userId, plain)).toMatchObject({
    id: plain,
    userId,
    day: '2026-11-05',
    minute: null,
    title: '',
    body: 'Rain all day.',
    isList: false,
    color: '',
    labels: [],
    photos: [],
    pinned: false,
    archivedAt: null,
  });
  const whole = {
    minute: 1290,
    title: 'To buy',
    body: '[x] Bread\n[ ] Apples',
    isList: true,
    color: 'teal' as const,
    labels: ['Home'],
    photos: [photo(1), photo(2)],
    pinned: true,
  };
  expect(await getDiaryEntry(userId, await write(whole))).toMatchObject(whole);
  expect(await getDiary(userId)).toHaveLength(2);
});

it('changes only what is named, and tidies the labels', async () => {
  const id = await write({title: 'Weather', labels: ['Home']});
  await updateDiaryEntry(id, {labels: [' Sky ', 'sky', 'Rain'], color: 'blue'});
  expect(await getDiaryEntry(userId, id)).toMatchObject({
    title: 'Weather',
    body: 'Rain all day.',
    labels: ['Sky', 'Rain'],
    color: 'blue',
  });
  await updateDiaryEntry(id, {labels: []});
  expect((await getDiaryEntry(userId, id))?.labels).toEqual([]);
});

it('puts an entry away and brings it back; away, it is not pinned', async () => {
  const id = await write({pinned: true});
  await setDiaryArchived(id, 1_800_000_000_000);
  expect(await getDiaryEntry(userId, id)).toMatchObject({archivedAt: 1_800_000_000_000, pinned: false});
  await setDiaryArchived(id, null);
  expect(await getDiaryEntry(userId, id)).toMatchObject({archivedAt: null, pinned: false});
});

it('tells the entries of some days in the order they were written, those put away too', async () => {
  await write({day: '2026-11-04', title: 'before'});
  await write({title: 'evening', minute: 1200});
  await write({title: 'no time'});
  const morning = await write({title: 'morning', minute: 480});
  await setDiaryArchived(morning, 5);
  await write({day: '2026-11-07', title: 'last'});
  await write({day: '2026-11-08', title: 'after'});
  expect((await getDiaryIn(userId, '2026-11-05', '2026-11-07')).map(({title}) => title)).toEqual([
    'no time',
    'morning',
    'evening',
    'last',
  ]);
});

it('deletes one, and knows nobody else’s', async () => {
  const id = await write();
  expect(await getDiaryEntry('someone else', id)).toBeNull();
  await deleteDiaryEntry(id);
  expect(await getDiaryEntry(userId, id)).toBeNull();
  expect(await getDiary(userId)).toEqual([]);
});

it('refuses what a backup could not hold, and an entry that says nothing', async () => {
  await expect(write({body: '  \n'})).rejects.toThrow('noTitle');
  await expect(write({body: '[ ] ', isList: true})).rejects.toThrow('noTitle');
  await expect(write({title: 'x'.repeat(MAX_TEXT + 1)})).rejects.toThrow('tooLong');
  await expect(write({body: 'x'.repeat(MAX_DIARY + 1)})).rejects.toThrow('tooLong');
  await expect(write({minute: 1440})).rejects.toThrow('notATime');
  await expect(write({day: '2026-02-31'})).rejects.toThrow('notADay');
  const id = await write();
  await expect(updateDiaryEntry(id, {day: 'tomorrow' as IsoDay})).rejects.toThrow('notADay');
  expect(await getDiary(userId)).toHaveLength(1);
});

it('keeps an entry of photos alone, tells the names of all there are, and takes no more than it has room for', async () => {
  const id = await write({body: '', photos: [photo(1), photo(2)]});
  await write({photos: [photo(3)]});
  await write();
  expect((await getDiaryPhotoNames()).sort()).toEqual([photoName(1), photoName(2), photoName(3)]);
  await updateDiaryEntry(id, {photos: [photo(2)]});
  expect((await getDiaryEntry(userId, id))?.photos).toEqual([photo(2)]);
  const many = Array.from({length: MAX_PHOTOS + 1}, (_, i) => photo(i));
  await expect(updateDiaryEntry(id, {photos: many})).rejects.toThrow('tooLong');
});
