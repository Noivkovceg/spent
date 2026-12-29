/**
 * Writing in the diary (Spent): it is kept without a Save, as text or as a list, with its day, paper and
 * labels; one left empty is deleted, with a way back. Real LokiJS database, the app's own English, 6 Nov 2026.
 */
import '../../../../../src/i18n';
import React from 'react';
import {AppState} from 'react-native';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {createDiaryEntry, getDiary, getDiaryEntry} from '../../../../../src/data/services/diaryService';
import * as service from '../../../../../src/data/services/diaryService';
import {DiaryEntryScreen} from '../../../../../src/features/diary/screens/DiaryEntryScreen';
import {goBack} from '../../../../../src/platform/navigationUtils';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

let mockParams: {entryId?: string; day?: string; minute?: number} | undefined;
const mockListeners = new Map<string, () => void>();
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
  useNavigation: () => mockNavigation,
}));
const mockNavigation = {
  addListener: (event: string, listener: () => void) => {
    mockListeners.set(event, listener);
    return () => mockListeners.delete(event);
  },
};

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(30_000);

let userId: string;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date('2026-11-06T21:30:00'), advanceTimers: true});
  jest.mocked(goBack).mockClear();
  mockListeners.clear();
  ({userId} = await seedAccounts());
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const show = async (params?: typeof mockParams) => {
  mockParams = params;
  await renderInApp(<DiaryEntryScreen />);
  await screen.findByTestId('entry-title');
};
/** Past the moment after the last key, and the write after it. */
const rest = () => act(() => jest.advanceTimersByTimeAsync(800));
const say = (event: 'blur' | 'beforeRemove') =>
  act(async () => {
    mockListeners.get(event)?.();
    await jest.advanceTimersByTimeAsync(50);
  });
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const only = async () => {
  const entries = await getDiary(userId);
  expect(entries).toHaveLength(1);
  return entries[0];
};

it('a new entry is kept a moment after it is written, once, at the time it was begun', async () => {
  await show();
  expect(screen.getByText('Saves by itself')).toBeTruthy();
  expect(screen.getByTestId('entry-menu')).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId('entry-body'), 'Rain');
  expect(await getDiary(userId)).toEqual([]);
  await rest();
  expect(await only()).toMatchObject({day: '2026-11-06', minute: 21 * 60 + 30, title: '', body: 'Rain'});
  expect(screen.getByText('Saved')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('entry-body'), 'Rain all day');
  await fireEvent.changeText(screen.getByTestId('entry-title'), 'Weather');
  await rest();
  expect(await only()).toMatchObject({title: 'Weather', body: 'Rain all day'});
});

it('is kept at once when the page or the app is left, and written no more than needed', async () => {
  const update = jest.spyOn(service, 'updateDiaryEntry');
  const states: Array<(state: string) => void> = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    states.push(listener as (state: string) => void);
    return {remove: () => undefined} as never;
  });
  await show({day: '2026-11-04'});
  await fireEvent.changeText(screen.getByTestId('entry-body'), 'Rain');
  await say('blur');
  // About another day: at no time in particular.
  expect(await only()).toMatchObject({day: '2026-11-04', minute: null, body: 'Rain'});
  await fireEvent.changeText(screen.getByTestId('entry-body'), 'Rain, then sun');
  await act(async () => {
    states.forEach(tell => tell('background'));
    await jest.advanceTimersByTimeAsync(50);
  });
  expect(await only()).toMatchObject({body: 'Rain, then sun'});
  await say('beforeRemove');
  await rest();
  expect(update).toHaveBeenCalledTimes(1);
});

it('one left with nothing in it is not kept; one emptied is deleted, and Undo has what it said', async () => {
  await show();
  await fireEvent.changeText(screen.getByTestId('entry-body'), '  ');
  await say('beforeRemove');
  expect(await getDiary(userId)).toEqual([]);
  await screen.unmount();

  const id = await createDiaryEntry(userId, {day: '2026-11-05', body: 'Rain'});
  await show({entryId: id});
  await fireEvent.changeText(screen.getByTestId('entry-body'), '');
  await rest();
  // Not yet: someone may be writing it anew.
  expect(await only()).toMatchObject({body: 'Rain'});
  await say('beforeRemove');
  expect(screen.getByText('Deleted "Rain"')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', {name: 'Undo'}));
  await rest();
  expect(await only()).toMatchObject({id, body: 'Rain'});
});

it('text becomes a list and back; Enter begins the next thing, and what was ticked stands below', async () => {
  await show();
  await fireEvent.changeText(screen.getByTestId('entry-body'), 'Bread\nApples');
  await press('entry-list');
  const items = () => screen.getAllByTestId(/^item-/).map(({props}) => props['value']);
  expect(items()).toEqual(['Bread', 'Apples']);
  const [bread] = screen.getAllByTestId(/^item-/);
  await fireEvent(bread as never, 'submitEditing');
  expect(items()).toEqual(['Bread', '', 'Apples']);
  // Several lines pasted in are several things.
  await fireEvent.changeText(screen.getAllByTestId(/^item-/)[1] as never, 'Milk\n\nTea');
  expect(items()).toEqual(['Bread', 'Milk', 'Tea', 'Apples']);
  await fireEvent.press(screen.getByRole('checkbox', {name: 'Bread'}));
  expect(items()).toEqual(['Milk', 'Tea', 'Apples', 'Bread']);
  expect(screen.getByText('1 ticked')).toBeTruthy();
  await press('add-item');
  await fireEvent.press(screen.getByRole('button', {name: 'Remove Tea'}));
  await rest();
  // The empty line is only on the page.
  expect(await only()).toMatchObject({isList: true, body: '[x] Bread\n[ ] Milk\n[ ] Apples'});
  await press('entry-list');
  expect(screen.getByTestId('entry-body')).toHaveProp('value', 'Bread\nMilk\nApples');
});

it('Backspace on an empty thing takes it off the list, but never the first', async () => {
  await show();
  await press('entry-list');
  const first = () => screen.getAllByTestId(/^item-/);
  await fireEvent(first()[0] as never, 'keyPress', {nativeEvent: {key: 'Backspace'}});
  expect(first()).toHaveLength(1);
  await fireEvent(first()[0] as never, 'submitEditing');
  expect(first()).toHaveLength(2);
  await fireEvent(first()[1] as never, 'keyPress', {nativeEvent: {key: 'Backspace'}});
  expect(first()).toHaveLength(1);
});

it('has a paper, labels and a pin', async () => {
  const id = await createDiaryEntry(userId, {day: '2026-11-05', body: 'Rain', labels: ['Weather']});
  await createDiaryEntry(userId, {day: '2026-11-05', body: 'Other', labels: ['Ideas']});
  await show({entryId: id});
  await press('entry-paper');
  await fireEvent.press(screen.getByRole('radio', {name: 'Teal'}));
  expect(screen.getByRole('radio', {name: 'Teal'})).toBeChecked();
  await press('entry-pin');
  const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
  await press('entry-labels');
  const payload = sheet.mock.calls.at(-1)?.[1]?.payload as {
    chosen: string[];
    known: string[];
    onChange: (labels: string[]) => void;
  };
  expect(payload).toMatchObject({chosen: ['Weather'], known: ['Ideas', 'Weather']});
  await act(async () => payload.onChange(['Weather', 'Autumn']));
  expect(screen.getByRole('button', {name: 'Labels, Weather, Autumn'})).toBeTruthy();
  await rest();
  expect(await getDiaryEntry(userId, id)).toMatchObject({color: 'teal', pinned: true, labels: ['Weather', 'Autumn']});
});

it('moves to another day, and to no time', async () => {
  const id = await createDiaryEntry(userId, {day: '2026-11-05', minute: 540, body: 'Rain'});
  await show({entryId: id});
  const open = jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(({mode, onChange}) => {
    const event = {nativeEvent: {timestamp: 0, utcOffset: 0}};
    if (mode === 'date') {
      onChange?.({...event, type: 'set'}, new Date('2026-11-02T09:00:00'));
    } else {
      onChange?.({...event, type: 'neutralButtonPressed'}, undefined);
    }
  });
  await press('entry-day');
  await press('entry-time');
  expect(open).toHaveBeenCalledTimes(2);
  await rest();
  expect(await getDiaryEntry(userId, id)).toMatchObject({day: '2026-11-02', minute: null});
});

it('its menu deletes or puts away what was just typed too, and closes the page', async () => {
  const id = await createDiaryEntry(userId, {day: '2026-11-05', body: 'Rain'});
  await show({entryId: id});
  await fireEvent.changeText(screen.getByTestId('entry-body'), 'Sun');
  const sheet = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
  await press('entry-menu');
  await act(() => jest.advanceTimersByTimeAsync(50));
  const payload = sheet.mock.calls.at(-1)?.[1]?.payload as {
    title: string;
    extraActions: Array<{name: string; onPress: () => void}>;
  };
  expect(payload.title).toBe('Sun');
  expect(payload.extraActions.map(({name}) => name)).toEqual(['archive', 'task', 'share']);
  await act(async () => {
    payload.extraActions[0]?.onPress();
    await jest.advanceTimersByTimeAsync(50);
  });
  expect(goBack).toHaveBeenCalled();
  expect(await getDiaryEntry(userId, id)).toMatchObject({body: 'Sun', archivedAt: expect.any(Number)});
});

it('says so when it cannot be written, and keeps the words on the page', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  await show();
  jest.spyOn(service, 'createDiaryEntry').mockRejectedValueOnce(new Error('full'));
  await fireEvent.changeText(screen.getByTestId('entry-body'), 'Rain');
  await rest();
  expect(screen.getByText(/^This entry could not be saved/)).toBeTruthy();
  expect(screen.getByTestId('entry-body')).toHaveProp('value', 'Rain');
});
