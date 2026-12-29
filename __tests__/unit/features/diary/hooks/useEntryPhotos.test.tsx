/**
 * Photos on their way into an entry and out of it (Spent): added to those there are at that moment, never
 * more than there is room for, and one taken out goes back where it was.
 */
import '../../../../../src/i18n';
import {act} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import type {DiaryPhoto} from '../../../../../src/domain/diary';
import {useEntryPhotos} from '../../../../../src/features/diary/hooks/useEntryPhotos';
import * as errorLog from '../../../../../src/platform/errorLog';
import {photoName} from '../../../../harness/diaryEntry';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);
const mockPick = jest.fn();
jest.mock('../../../../../src/data/photos', () => ({
  hasPhotos: () => true,
  pickPhotos: (room: number) => mockPick(room),
  clearPhotos: async () => undefined,
}));
const mockOffer = jest.fn();
jest.mock('../../../../../src/ui/context/UndoContext', () => ({
  ...jest.requireActual('../../../../../src/ui/context/UndoContext'),
  useUndo: () => ({offer: mockOffer, hidden: new Set()}),
}));

const photo = (figure: number): DiaryPhoto => ({name: photoName(figure), width: 4, height: 3});
let photos: readonly DiaryPhoto[];
const mounted = async () => {
  const {result} = await renderHookInApp(() =>
    useEntryPhotos(
      () => photos,
      next => {
        photos = next;
      },
    ),
  );
  return result;
};
beforeEach(() => {
  photos = [photo(1)];
  mockPick.mockReset();
  mockOffer.mockClear();
  resetDialogs();
});
afterEach(() => jest.restoreAllMocks());

it('adds to what the entry has by the time they are chosen, and no more than fits', async () => {
  const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
  const result = await mounted();
  result.current.add();
  const payload = sheet.mock.calls.at(-1)?.[1]?.payload as {extraActions: Array<{name: string; onPress: () => void}>};
  mockPick.mockImplementation(async () => {
    photos = [photo(1), photo(2)]; // one more came in while the page was open
    return {photos: Array.from({length: 19}, (_, i) => photo(i + 3)), failed: 0};
  });
  await act(async () => payload.extraActions[0]?.onPress());
  expect(photos).toHaveLength(20);
  expect(photos.slice(0, 3)).toEqual([photo(1), photo(2), photo(3)]);
  expect(result.current.busy).toBe(false);
});

it('what went wrong is said and written down, and the entry stays as it was', async () => {
  const log = jest.spyOn(errorLog, 'appendErrorLog').mockImplementation(() => undefined);
  const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
  const result = await mounted();
  result.current.add();
  const payload = sheet.mock.calls.at(-1)?.[1]?.payload as {extraActions: Array<{name: string; onPress: () => void}>};
  mockPick.mockRejectedValue(new Error('full'));
  await act(async () => payload.extraActions[0]?.onPress());
  expect(dialogsSaid()).toEqual(['warning: This photo could not be added.']);
  expect(log).toHaveBeenCalledTimes(1);
  expect(photos).toEqual([photo(1)]);
  expect(result.current.busy).toBe(false);
});

it('Undo puts a photo back in its place', async () => {
  photos = [photo(1), photo(2), photo(3)];
  const result = await mounted();
  await act(async () => result.current.remove(photo(2)));
  expect(photos).toEqual([photo(1), photo(3)]);
  await act(async () => mockOffer.mock.calls[0]?.[0].undo());
  expect(photos).toEqual([photo(1), photo(2), photo(3)]);
});
