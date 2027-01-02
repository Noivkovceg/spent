/** Pictures no entry has any more are cleared away (Spent), and never those of a database that came up empty. */
import {createDiaryEntry, deleteDiaryEntry} from '../../../../src/data/services/diaryService';
import {clearLeftPhotos, startPhotoKeeping} from '../../../../src/features/diary/photoKeeping';
import {createCategory, createExpense} from '../../../harness/services';
import {seedAccounts} from '../../../harness/accountsSeed';
import {photoName} from '../../../harness/diaryEntry';

const mockClear = jest.fn().mockResolvedValue(undefined);
let mockHas = true;
jest.mock('../../../../src/data/photos', () => ({
  hasPhotos: () => mockHas,
  clearPhotos: (kept: string[], ageMs: number) => mockClear(kept, ageMs),
}));

const DAY_MS = 86_400_000;
const photo = (figure: number) => ({name: photoName(figure), width: 4, height: 3});
beforeEach(() => {
  mockClear.mockClear();
  mockHas = true;
});

it('keeps what the entries have, and the rest for a day', async () => {
  await clearLeftPhotos();
  // Nobody has begun yet, or the data did not open.
  expect(mockClear).not.toHaveBeenCalled();
  const {userId} = await seedAccounts();
  await createDiaryEntry(userId, {day: '2026-11-05', photos: [photo(1), photo(2)]});
  await createDiaryEntry(userId, {day: '2026-11-05', body: 'Rain'});
  const gone = await createDiaryEntry(userId, {day: '2026-11-05', photos: [photo(3)]});
  await deleteDiaryEntry(gone);
  // The pictures of a receipt are kept with them.
  const food = await createCategory('Food', userId, 'pizza', '#111111', 'expense');
  await createExpense(userId, 'Lunch', 5, '', food, '2026-11-05T10:00:00', {receipts: [photo(4)]});
  await clearLeftPhotos();
  expect(mockClear).toHaveBeenCalledWith([photoName(1), photoName(2), photoName(4)], DAY_MS);
});

it('does it once at the start, and not where there are no photos', async () => {
  await seedAccounts();
  mockClear.mockClear(); // it wipes what was there before
  const stop = startPhotoKeeping();
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(mockClear).toHaveBeenCalledTimes(1);
  stop();
  mockHas = false;
  await clearLeftPhotos();
  expect(mockClear).toHaveBeenCalledTimes(1);
});
