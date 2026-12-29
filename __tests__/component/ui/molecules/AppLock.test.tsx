/**
 * The cover in front of a locked app (Spent): its name and Unlock, and nothing of the app to see or to
 * hear. Begun locked, the app is not drawn; locked later, it stays as it was underneath, above its open
 * sheets and dialogs too. Android's back leaves the app.
 */
import React, {useEffect, useState} from 'react';
import {BackHandler, Text, TextInput, View} from 'react-native';
import {act, fireEvent, render, screen} from '@testing-library/react-native';
import {AppLock} from '../../../../src/ui/molecules/AppLock';
import {DialogProvider, useDialog} from '../../../../src/ui/context/DialogContext';
import {ThemeProvider} from '../../../../src/ui/context/ThemeContext';
import {DialogView} from '../../../../src/ui/molecules/DialogView';
import type {LockCover} from '../../../../src/data/appLock';
import '../../../../src/i18n';

// The first case waits for the whole of what the dialogs load.
jest.setTimeout(30_000);

let mockCover: LockCover = 'open';
const mockListeners = new Set<() => void>();
const mockUnlock = jest.fn(async () => undefined);
jest.mock('../../../../src/data/appLock', () => ({
  getLockCover: () => mockCover,
  subscribeLockCover: (listener: () => void) => {
    mockListeners.add(listener);
    return () => mockListeners.delete(listener);
  },
  startAppLock: () => () => undefined,
  unlock: () => mockUnlock(),
}));

const become = (cover: LockCover) =>
  act(async () => {
    mockCover = cover;
    mockListeners.forEach(listener => listener());
  });

const mounted = jest.fn();
const Content = () => {
  const [note, setNote] = useState('');
  useEffect(() => {
    mounted();
  }, []);
  return (
    <View>
      <Text>Taxi, 25 TMT</Text>
      <TextInput accessibilityLabel="Note" value={note} onChangeText={setNote} />
    </View>
  );
};
let ask: ReturnType<typeof useDialog>['showAlert'];
const Asker = () => {
  ask = useDialog().showAlert;
  return null;
};
const app = (
  <ThemeProvider>
    <AppLock>
      <DialogProvider DialogView={DialogView}>
        <Content />
        <Asker />
      </DialogProvider>
    </AppLock>
  </ThemeProvider>
);

/** The window the cover has of its own, above the app's; dialogs have theirs. */
const coverWindow = () => {
  const [modal] = screen.container.queryAll(node => node.type === 'Modal' && node.props['animationType'] === 'none');
  if (!modal) {
    throw new Error('the cover has no window of its own');
  }
  return modal;
};

const exitApp = jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => undefined);
beforeEach(() => {
  mockCover = 'open';
  mounted.mockClear();
  mockUnlock.mockClear();
  exitApp.mockClear();
});

it('is not there for someone who never locks', async () => {
  await render(app);
  expect(screen.getByText('Taxi, 25 TMT')).toBeOnTheScreen();
  expect(screen.queryByTestId('lock-cover')).toBeNull();
});

it('begun locked, draws nothing of the app until it is opened', async () => {
  mockCover = 'locked';
  await render(app);
  expect(mounted).not.toHaveBeenCalled();
  expect(screen.getByRole('header', {name: 'Spent'})).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', {name: 'Unlock'}));
  expect(mockUnlock).toHaveBeenCalledTimes(1);
  await become('open');
  expect(screen.getByText('Taxi, 25 TMT')).toBeOnTheScreen();
  expect(screen.queryByText('Spent')).toBeNull();
});

it('locked later, hides the app from the eye and the screen reader, and gives back what was typed', async () => {
  await render(app);
  await fireEvent.changeText(screen.getByLabelText('Note'), 'half a word');
  await become('away');
  expect(screen.getByTestId('lock-cover')).toBeOnTheScreen();
  await become('locked');
  // Queries look past what is hidden from a screen reader.
  expect(screen.queryByText('Taxi, 25 TMT')).toBeNull();
  // Over the sheets and dialogs that were open, in a window of its own.
  expect(coverWindow().props).toEqual(expect.objectContaining({visible: true, animationType: 'none'}));
  await become('open');
  expect(mounted).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Note')).toHaveProp('value', 'half a word');
  expect(screen.getByText('Taxi, 25 TMT')).toBeOnTheScreen();
});

it('back leaves the app, from the window and from the one above it', async () => {
  const heard: Array<Parameters<typeof BackHandler.addEventListener>[1]> = [];
  const press = {} as Parameters<(typeof heard)[number]>[0]; // the cover does not read the event
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    heard.push(handler);
    return {remove: () => heard.splice(heard.indexOf(handler), 1)};
  });
  await render(app);
  expect(heard).toHaveLength(0);
  await become('locked');
  expect(heard.map(handler => handler(press))).toEqual([true]);
  coverWindow().props['onRequestClose']();
  expect(exitApp).toHaveBeenCalledTimes(2);
  await become('open');
  expect(heard).toHaveLength(0);
});

it('a dialog that comes meanwhile waits for the app to open', async () => {
  await render(app);
  await become('locked');
  let answered: Promise<unknown> | null = null;
  await act(async () => {
    answered = ask({message: 'That folder is not on this phone.'});
  });
  expect(screen.queryByText('That folder is not on this phone.')).toBeNull();
  await become('open');
  expect(screen.getByText('That folder is not on this phone.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', {name: 'OK'}));
  await answered;
});
