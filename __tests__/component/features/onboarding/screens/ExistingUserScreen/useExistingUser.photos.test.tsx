/**
 * The diary's photos on the way back in (Spent). A backup with photos is a ZIP: they are put in place once
 * the user has agreed, before the entries that show them. Those of an automatic backup lie beside it, and
 * come back from the folder the user shows. Real LokiJS database and importer; the phone's side is a stand-in.
 */
import {readFileSync} from 'node:fs';
import {act} from '@testing-library/react-native';
import RNFS from 'react-native-fs';
import {pick} from '@react-native-documents/picker';
import {database} from '../../../../../../src/data/database/database';
import {useExistingUser} from '../../../../../../src/features/onboarding/screens/ExistingUserScreen/useExistingUser';
import {seedAccounts} from '../../../../../harness/accountsSeed';
import {answerNextDialog, dialogsSaid, resetDialogs} from '../../../../../harness/mocks/dialogs';
import {fromRoot} from '../../../../../harness/paths';
import {renderHookInApp} from '../../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../../src/ui/context/DialogContext', () =>
  require('../../../../../harness/mocks/dialogs').dialogContextMock(),
);
jest.mock('../../../../../../src/platform/storagePermission', () => ({requestStoragePermission: async () => true}));
jest.mock('../../../../../../src/native/specs/NativeBackup', () => ({
  __esModule: true,
  default: {decrypt: async () => mockBackup},
}));
const mockUnpack = jest.fn<Promise<string | null>, [string]>();
const mockAdopt = jest.fn<Promise<void>, []>();
const mockMissing = jest.fn<Promise<string[]>, [string[]]>();
const mockRestore = jest.fn<Promise<number | null>, [string[], string]>();
jest.mock('../../../../../../src/data/photos', () => ({
  unpackWithPhotos: (uri: string) => mockUnpack(uri),
  adoptPhotos: () => mockAdopt(),
  missingPhotos: (names: string[]) => mockMissing(names),
  restorePhotos: (names: string[], passphrase: string) => mockRestore(names, passphrase),
  clearPhotos: async () => undefined,
}));

const mockBackup = readFileSync(fromRoot('__tests__', 'contract', 'fixtures', 'legacy', 'v12_app_times.json'), 'utf8');
const PHOTOS = ['3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607.jpg', '9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d.jpg'];
const written = () => database.get('diary_entries').query().fetchCount();

beforeEach(() => {
  resetDialogs();
  jest
    .mocked(pick)
    .mockResolvedValue([{uri: 'content://b/spent', name: 'spent', size: 2048, error: null}] as unknown as Awaited<
      ReturnType<typeof pick>
    >); // only the fields the hook reads
  mockUnpack.mockReset().mockResolvedValue(null);
  mockAdopt.mockReset().mockResolvedValue(undefined);
  mockMissing.mockReset().mockResolvedValue([]);
  mockRestore.mockReset().mockResolvedValue(2);
});
const open = async () => {
  const {result} = await renderHookInApp(() => useExistingUser());
  await act(() => result.current.importData());
  return result;
};

it('a ZIP puts its photos in place before the entries that show them', async () => {
  mockUnpack.mockResolvedValue(mockBackup);
  mockAdopt.mockImplementation(async () => expect(await written()).toBe(0));
  const result = await open();
  expect(mockUnpack).toHaveBeenCalledWith('content://b/spent');
  expect(mockAdopt).toHaveBeenCalledTimes(1);
  expect(result.current.isSyncComplete).toBe(true);
  expect(await written()).toBe(3);
  expect(mockMissing).toHaveBeenCalledWith(PHOTOS);
  expect(result.current.photosLeft).toBe(0);
});

it('touches no photo when the user keeps what is on the phone', async () => {
  await seedAccounts();
  answerNextDialog(false);
  mockUnpack.mockResolvedValue(mockBackup);
  await open();
  expect(dialogsSaid()).toEqual(['warning: existingUser.replaceDataWarning']);
  expect(mockAdopt).not.toHaveBeenCalled();
});

it('a ZIP of something else, or one that cannot be read, is refused as any wrong file is', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  jest.mocked(RNFS.readFile).mockResolvedValue('PK not json');
  mockUnpack.mockResolvedValue('');
  expect((await open()).current.uploadMessage).toBe('existingUser.invalidJson');
  mockUnpack.mockRejectedValue(new Error('damaged'));
  expect((await open()).current.uploadMessage).toBe('existingUser.invalidJson');
  expect(mockAdopt).not.toHaveBeenCalled();
  log.mockRestore();
});

describe('an automatic backup', () => {
  beforeEach(() => {
    jest.mocked(RNFS.readFile).mockImplementation(async (_path: string, encoding?: string) => {
      if (encoding !== 'base64') {
        throw new Error('Invalid continuation byte');
      }
      return 'WkVST0JBSwEB';
    });
    mockMissing.mockResolvedValue(PHOTOS);
  });
  const opened = async () => {
    const result = await open();
    await act(() => result.current.unlock('correct horse'));
    expect(result.current.isSyncComplete).toBe(true);
    return result;
  };

  it('says how many photos lie beside it, and brings them from the folder shown', async () => {
    const result = await opened();
    expect(result.current).toMatchObject({photosLeft: 2, photosBack: 0, canBringPhotos: true});
    // The folder page was left.
    mockRestore.mockResolvedValueOnce(null);
    await act(() => result.current.bringPhotos());
    expect(result.current).toMatchObject({photosLeft: 2, photosBack: 0});
    // Another folder has one of them.
    mockRestore.mockResolvedValueOnce(1);
    mockMissing.mockResolvedValue(PHOTOS.slice(1));
    await act(() => result.current.bringPhotos());
    expect(mockRestore).toHaveBeenLastCalledWith(PHOTOS, 'correct horse');
    expect(result.current).toMatchObject({photosLeft: 1, photosBack: 1, bringingPhotos: false});
  });

  it('says so when the folder cannot be read', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const result = await opened();
    mockRestore.mockRejectedValue(new Error('gone'));
    await act(() => result.current.bringPhotos());
    expect(dialogsSaid().at(-1)).toBe('warning: existingUser.photosFailed');
    expect(result.current).toMatchObject({photosLeft: 2, bringingPhotos: false});
    log.mockRestore();
  });
});

it('a plain JSON whose photos are not here says so, and has no folder to ask for', async () => {
  jest.mocked(RNFS.readFile).mockResolvedValue(mockBackup);
  mockMissing.mockResolvedValue(PHOTOS);
  const result = await open();
  expect(result.current).toMatchObject({isSyncComplete: true, photosLeft: 2, canBringPhotos: false});
  await act(() => result.current.bringPhotos());
  expect(mockRestore).not.toHaveBeenCalled();
});
