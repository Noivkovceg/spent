/**
 * The diary's page (Spent): entries by month with the pinned first, words, labels, papers and the archive
 * to narrow it, and what a long press offers. Real LokiJS database, the app's own English, 6 Nov 2026.
 */
import '../../../../../src/i18n';
import React from 'react';
import {Share} from 'react-native';
import {act, fireEvent, screen, waitFor} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {
  createDiaryEntry,
  getDiary,
  getDiaryEntry,
  setDiaryArchived,
} from '../../../../../src/data/services/diaryService';
import {diaryViewPreference} from '../../../../../src/features/diary/diaryView';
import {DiaryScreen} from '../../../../../src/features/diary/screens/DiaryScreen';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {photoName} from '../../../../harness/diaryEntry';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const mockShare = jest.fn().mockResolvedValue(undefined);
jest.mock('../../../../../src/data/photos', () => ({
  hasPhotos: () => true,
  clearPhotos: async () => undefined,
  sharePhotos: (names: string[], text: string, title: string) => mockShare(names, text, title),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

let userId: string;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date('2026-11-06T12:00:00'), advanceTimers: true});
  jest.mocked(navigate).mockClear();
  diaryViewPreference.set('cards');
  ({userId} = await seedAccounts());
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const write = (title: string, over: Partial<Parameters<typeof createDiaryEntry>[1]> = {}) =>
  createDiaryEntry(userId, {day: '2026-11-05', title, ...over});
const show = async (first: string) => {
  await renderInApp(<DiaryScreen />);
  await screen.findAllByText(first);
};
const cards = () => screen.queryAllByTestId(/^entry-/).map(card => String(card.props['accessibilityLabel']));
const search = (words: string) => fireEvent.changeText(screen.getByPlaceholderText('Search the diary'), words);

/** What the long press's sheet was given. */
const menuOf = async (id: string) => {
  const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
  await fireEvent(screen.getByTestId(`entry-${id}`), 'longPress');
  const payload = sheet.mock.calls.at(-1)?.[1]?.payload as {
    title: string;
    onDelete: () => void;
    extraActions: Array<{name: string; label: string; onPress: () => void}>;
  };
  return {
    ...payload,
    press: (name: string) => act(async () => payload.extraActions.find(a => a.name === name)?.onPress()),
  };
};

it('says what it is for while it is empty, and begins an entry', async () => {
  await show('Room for your thoughts');
  expect(screen.queryByPlaceholderText('Search the diary')).toBeNull();
  await fireEvent.press(screen.getByRole('button', {name: 'Write in the diary'}));
  expect(navigate).toHaveBeenCalledWith('DiaryEntryScreen', {});
});

it('lists the pinned first, then month by month, and opens one', async () => {
  const rain = await write('Rain', {minute: 540, labels: ['Weather']});
  await write('Older', {day: '2026-10-02'});
  await write('Plans', {day: '2026-01-01', pinned: true});
  await write('', {body: '[x] Bread\n[ ] Apples', isList: true, day: '2026-11-04'});
  await show('Rain');
  expect(screen.getAllByRole('header').map(({props}) => props['accessibilityLabel'] ?? props['children'])).toEqual(
    expect.arrayContaining(['Pinned', 'November 2026', 'October 2026']),
  );
  expect(cards()).toHaveLength(4);
  expect(cards()).toContain('Rain, Thu, Nov 5, 9:00 AM');
  // A list shows what is still to do before what is done.
  expect(screen.getAllByText(/^(Bread|Apples)$/).map(({props}) => props['children'])).toEqual(['Apples', 'Bread']);
  await fireEvent.press(screen.getByTestId(`entry-${rain}`));
  expect(navigate).toHaveBeenCalledWith('DiaryEntryScreen', {entryId: rain});
});

it('is narrowed by words, by a label, by a paper and to the archive', async () => {
  await write('Rain', {labels: ['Weather']});
  await write('Plans', {color: 'blue'});
  const old = await write('Old thoughts');
  await setDiaryArchived(old, 5);
  await show('Rain');
  expect(cards()).toHaveLength(2);
  await search('thou');
  expect(cards()).toEqual(['Old thoughts, Thu, Nov 5']);
  await search('nothing like it');
  expect(screen.getByText('Nothing here fits that.')).toBeTruthy();
  await search('');

  const chip = (name: string) => screen.getByRole('radio', {name});
  expect(chip('All')).toBeChecked();
  await fireEvent.press(chip('Weather'));
  expect(cards()).toEqual(['Rain, Thu, Nov 5']);
  await fireEvent.press(chip('Blue'));
  expect(cards()).toEqual(['Plans, Thu, Nov 5']);
  await fireEvent.press(chip('Archive'));
  expect(cards()).toEqual(['Old thoughts, Thu, Nov 5']);
  // A second tap shows everything again.
  await fireEvent.press(chip('Archive'));
  expect(cards()).toHaveLength(2);
});

it('a long press pins, puts away, makes a task and shares', async () => {
  const id = await write('Rain', {body: 'All day.'});
  await show('Rain');
  const share = jest.spyOn(Share, 'share').mockResolvedValue({action: 'sharedAction', activityType: undefined});
  const menu = await menuOf(id);
  expect(menu.title).toBe('Rain');
  await menu.press('pin');
  expect(await getDiaryEntry(userId, id)).toMatchObject({pinned: true});
  await menu.press('share');
  expect(share).toHaveBeenCalledWith({message: 'Rain\n\nAll day.'});
  await menu.press('task');
  expect(navigate).toHaveBeenCalledWith('TaskScreen', {title: 'Rain'});

  await screen.findByText('Pinned');
  await (await menuOf(id)).press('archive');
  await waitFor(() => expect(cards()).toEqual([]));
  await fireEvent.press(screen.getByRole('button', {name: 'Undo'}));
  await waitFor(() => expect(cards()).toHaveLength(1));
  // Back as it was, on top.
  expect(await getDiaryEntry(userId, id)).toMatchObject({pinned: true, archivedAt: null});
});

it('deletes with a way back, and for good once that is gone', async () => {
  const id = await write('Rain');
  await show('Rain');
  const menu = await menuOf(id);
  await act(async () => menu.onDelete());
  expect(screen.getByText('Deleted "Rain"')).toBeTruthy();
  expect(cards()).toEqual([]);
  await fireEvent.press(screen.getByRole('button', {name: 'Undo'}));
  expect(cards()).toHaveLength(1);
  await act(async () => menu.onDelete());
  await act(() => jest.advanceTimersByTimeAsync(9000));
  expect(await getDiary(userId)).toEqual([]);
});

it('is shown side by side or one under another, and remembers which', async () => {
  await write('Rain');
  await show('Rain');
  await fireEvent.press(screen.getByRole('button', {name: 'Show one under another'}));
  expect(diaryViewPreference.get()).toBe('list');
  expect(screen.getByRole('button', {name: 'Show side by side'})).toBeTruthy();
});

it('a card begins with its photos and counts those there is no room for; sharing it takes them along', async () => {
  const photos = [1, 2, 3, 4, 5].map(figure => ({name: photoName(figure), width: 1600, height: 1200}));
  const words = await write('Rain', {body: 'All day', photos});
  await write('', {photos: photos.slice(0, 1), minute: 540});
  await write('', {photos: photos.slice(0, 2)});
  await show('Rain');
  expect(cards()).toEqual(expect.arrayContaining(['Photo, Thu, Nov 5, 9:00 AM', '2 photos, Thu, Nov 5']));
  expect(screen.getAllByTestId(/^photo-/)).toHaveLength(3 + 1 + 2);
  expect(screen.getByText('+2')).toBeTruthy();
  const {press} = await menuOf(words);
  await press('share');
  expect(mockShare).toHaveBeenCalledWith(
    photos.map(({name}) => name),
    'Rain\n\nAll day',
    'Share',
  );
});

it('a photo whose file is not on this phone leaves its place, not a hole', async () => {
  await write('Rain', {photos: [{name: photoName(1), width: 1600, height: 1200}]});
  await show('Rain');
  await fireEvent(screen.getByTestId(`photo-${photoName(1)}`), 'error');
  expect(screen.queryByTestId(`photo-${photoName(1)}`)).toBeNull();
  expect(screen.getByText('Rain')).toBeTruthy();
});
