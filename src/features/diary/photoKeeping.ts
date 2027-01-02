import {clearPhotos, hasPhotos} from '../../data/photos';
import {getDiaryPhotoNames} from '../../data/services/diaryService';
import {getReceiptNames} from '../../data/services/expenseService';
import {getAllUsers} from '../../data/services/userService';
import {afterInteractions} from '../../platform/afterInteractions';
import {logRejection} from '../../platform/errorLog';

/** Long enough for an entry being written, and for a deletion that is taken back. */
const DAY_MS = 86_400_000;

/**
 * Deletes the pictures no entry of the diary and no payment has any more. Never where there is no user: a database that came up empty
 * says nothing about the pictures. @internal Exported for tests.
 */
export const clearLeftPhotos = async (): Promise<void> => {
  if (hasPhotos() && (await getAllUsers()).length > 0) {
    const [written, receipts] = await Promise.all([getDiaryPhotoNames(), getReceiptNames()]);
    await clearPhotos([...written, ...receipts], DAY_MS);
  }
};

/** Once at each start, when the app has nothing better to do. */
export const startPhotoKeeping = (): (() => void) => {
  const waiting = afterInteractions(() => logRejection(clearLeftPhotos()));
  return () => waiting.cancel();
};
