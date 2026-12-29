/**
 * "Lock Spent" in Settings: there only where the phone can be asked; the switch moves once the phone's own
 * lock was passed, and says why when it cannot be. With it on, the widgets' amounts are off as well.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {SettingsScreen} from '../../../../../src/features/settings/screens/SettingsScreen';
import {WhatLeavesScreen} from '../../../../../src/features/settings/screens/WhatLeavesScreen';
import {appLockPreference} from '../../../../../src/platform/appLockPreference';
import {renderInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const mockAsk = jest.fn<Promise<string>, [string]>();
let mockModule: object | null = null;
jest.mock('../../../../../src/native/specs/NativeAppLock', () => ({
  __esModule: true,
  get default() {
    return mockModule; // read at each call, so a case can take the module away
  },
}));

beforeEach(() => {
  mockModule = {ask: mockAsk, takeAwayMs: () => 0, setSecure: jest.fn()};
  mockAsk.mockReset();
});
afterEach(async () => {
  await act(async () => appLockPreference.set(false));
});

const lockRow = () => screen.findByRole('switch', {name: /^Lock Spent/});
const press = async () => fireEvent.press(await lockRow());

it('is not offered where the phone cannot be asked', async () => {
  mockModule = null;
  await renderInApp(<SettingsScreen />);
  await screen.findByRole('switch', {name: 'Show amounts on widgets'});
  expect(screen.queryByRole('switch', {name: /^Lock Spent/})).toBeNull();
});

it('turns on after the phone’s lock was passed, and takes the widgets’ amounts with it', async () => {
  mockAsk.mockResolvedValue('passed');
  await renderInApp(<SettingsScreen />);
  expect(await lockRow()).not.toBeChecked();
  expect((await lockRow()).props['accessibilityLabel']).toContain('screenshots');
  await press();
  expect(await lockRow()).toBeChecked();
  const amounts = screen.getByRole('switch', {name: /^Show amounts on widgets/});
  expect(amounts).not.toBeChecked();
  expect(amounts).toBeDisabled();
  await press();
  expect(await lockRow()).not.toBeChecked();
  expect(screen.getByRole('switch', {name: 'Show amounts on widgets'})).toBeChecked();
});

it.each([
  ['noScreenLock', /has no screen lock/],
  ['failed', /couldn't check that it is you/],
])('stays off and says why: %s', async (answer, why) => {
  mockAsk.mockResolvedValue(answer);
  await renderInApp(<SettingsScreen />);
  await press();
  expect(await screen.findByText(why)).toBeOnTheScreen();
  expect(appLockPreference.get()).toBe(false);
});

it('stays as it was, with nothing said, when the question was put away', async () => {
  mockAsk.mockResolvedValue('dismissed');
  await renderInApp(<SettingsScreen />);
  await press();
  expect(await lockRow()).not.toBeChecked();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('"What leaves this device" no longer says that anyone can open it', async () => {
  await renderInApp(<WhatLeavesScreen />);
  expect(screen.getByText('Anyone who unlocks your phone can open Spent.')).toBeOnTheScreen();
  await act(async () => appLockPreference.set(true));
  expect(screen.queryByText('Anyone who unlocks your phone can open Spent.')).toBeNull();
  expect(screen.getByText("Anyone who knows your phone's PIN can open Spent.")).toBeOnTheScreen();
});
