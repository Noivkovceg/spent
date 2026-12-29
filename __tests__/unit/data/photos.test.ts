/**
 * The diary's pictures as the app asks for them (Spent). What the phone's side answers is checked; without
 * one (iOS) there is nothing to add, to clear away or to back up.
 */
import {
  adoptPhotos,
  backUpPhotos,
  clearPhotos,
  hasPhotos,
  missingPhotos,
  packWithPhotos,
  pickPhotos,
  restorePhotos,
  sharePhotos,
  takePhoto,
  unpackWithPhotos,
} from '../../../src/data/photos';
import type {Spec} from '../../../src/native/specs/NativePhotos';
import {photoName} from '../../harness/diaryEntry';

type Fake = {[K in keyof Omit<Spec, 'getConstants'>]: jest.Mock};
let mockNative: Fake | null;
jest.mock('../../../src/native/specs/NativePhotos', () => ({
  __esModule: true,
  get default() {
    return mockNative;
  },
}));

const [one, two] = [photoName(1), photoName(2)];
const photo = {name: one, width: 1600, height: 1200};

beforeEach(() => {
  mockNative = {
    pick: jest.fn().mockResolvedValue(JSON.stringify({photos: [photo], failed: 1})),
    take: jest.fn().mockResolvedValue(JSON.stringify({photos: [photo], failed: 0})),
    share: jest.fn().mockResolvedValue(undefined),
    sweep: jest.fn().mockResolvedValue(2),
    missing: jest.fn().mockResolvedValue(JSON.stringify([two])),
    pack: jest.fn().mockResolvedValue(undefined),
    unpack: jest.fn().mockResolvedValue('{"key":"x"}'),
    adopt: jest.fn().mockResolvedValue(1),
    backUp: jest.fn().mockResolvedValue(1),
    restore: jest.fn().mockResolvedValue(JSON.stringify({outcome: 'done', restored: 1})),
  };
});

it('hands on what the phone gives, and what it is asked', async () => {
  expect(hasPhotos()).toBe(true);
  expect(await pickPhotos(3)).toEqual({photos: [photo], failed: 1});
  expect(mockNative?.pick).toHaveBeenCalledWith(3);
  expect(await takePhoto()).toEqual({photos: [photo], failed: 0});
  await sharePhotos([one], 'Rain', 'Share');
  expect(mockNative?.share).toHaveBeenCalledWith([one], 'Rain', 'Share');
  await clearPhotos([one], 1000);
  expect(mockNative?.sweep).toHaveBeenCalledWith([one], 1000);
  expect(await missingPhotos([one, two])).toEqual([two]);
  await packWithPhotos('{}', [one], '/tmp/x.zip');
  expect(mockNative?.pack).toHaveBeenCalledWith('{}', [one], '/tmp/x.zip');
  expect(await unpackWithPhotos('content://x')).toBe('{"key":"x"}');
  await adoptPhotos();
  expect(mockNative?.adopt).toHaveBeenCalled();
  await backUpPhotos([one], 14);
  expect(mockNative?.backUp).toHaveBeenCalledWith([one], 14);
  expect(await restorePhotos([two], 'correct horse')).toBe(1);
  expect(mockNative?.restore).toHaveBeenCalledWith([two], 'correct horse');
});

it('a folder that was not chosen brought back nothing, which is not the same as none found', async () => {
  mockNative?.restore.mockResolvedValue(JSON.stringify({outcome: 'cancelled', restored: 0}));
  expect(await restorePhotos([two], 'correct horse')).toBeNull();
  mockNative?.restore.mockResolvedValue(JSON.stringify({outcome: 'done', restored: 0}));
  expect(await restorePhotos([two], 'correct horse')).toBe(0);
});

it('takes no answer that is not one: a name that is a place never reaches an entry', async () => {
  mockNative?.pick.mockResolvedValue(JSON.stringify({photos: [{...photo, name: '../x.jpg'}], failed: 0}));
  await expect(pickPhotos(1)).rejects.toThrow();
  mockNative?.take.mockResolvedValue('nothing');
  await expect(takePhoto()).rejects.toThrow();
});

it('asks about no pictures without asking the phone', async () => {
  expect(await missingPhotos([])).toEqual([]);
  expect(mockNative?.missing).not.toHaveBeenCalled();
});

it('without the phone’s side there are none', async () => {
  mockNative = null;
  expect(hasPhotos()).toBe(false);
  expect(await pickPhotos(3)).toEqual({photos: [], failed: 0});
  expect(await takePhoto()).toEqual({photos: [], failed: 0});
  expect(await missingPhotos([one])).toEqual([one]);
  expect(await unpackWithPhotos('content://x')).toBeNull();
  expect(await restorePhotos([one], 'x')).toBeNull();
  await expect(Promise.all([sharePhotos([one], '', ''), clearPhotos([], 0), adoptPhotos()])).resolves.toBeDefined();
  await expect(backUpPhotos([one], 14)).resolves.toBeUndefined();
  await expect(packWithPhotos('{}', [one], '/tmp/x.zip')).rejects.toThrow('photos');
});
