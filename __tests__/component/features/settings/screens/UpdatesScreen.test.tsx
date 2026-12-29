/**
 * Settings → Updates (Spent, 3.2): one thing to do in each state, said in words a person can act on. The
 * state's own ways are tested in unit/data/updates.test.ts.
 */
import React from 'react';
import {Linking} from 'react-native';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {
  askForUpdate,
  downloadUpdate,
  installUpdate,
  stopUpdate,
  updatesHere,
  type UpdateState,
} from '../../../../../src/data/updates';
import {SettingsScreen} from '../../../../../src/features/settings/screens/SettingsScreen';
import {UpdatesScreen} from '../../../../../src/features/settings/screens/UpdatesScreen';
import {WhatLeavesScreen} from '../../../../../src/features/settings/screens/WhatLeavesScreen';
import {goBack, navigate} from '../../../../../src/platform/navigationUtils';
import {updatesAutoPreference} from '../../../../../src/platform/updatePreferences';
import '../../../../../src/i18n';
import {resetEntitlement} from '../../../../harness/mocks/entitlement';
import {renderInApp} from '../../../../harness/render';

let mockState: UpdateState = {phase: 'idle'};
const mockListeners = new Set<() => void>();
jest.mock('../../../../../src/data/updates', () => ({
  updatesHere: jest.fn(() => 'install'),
  getUpdateState: () => mockState,
  subscribeUpdateState: (listener: () => void) => {
    mockListeners.add(listener);
    return () => mockListeners.delete(listener);
  },
  askForUpdate: jest.fn(() => Promise.resolve()),
  downloadUpdate: jest.fn(() => Promise.resolve()),
  installUpdate: jest.fn(() => Promise.resolve()),
  stopUpdate: jest.fn(),
}));
jest.mock('../../../../../src/platform/getVersion', () => ({getAppVersion: () => '3.1.0'}));
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));
jest.mock('../../../../../src/pro/entitlementStore', () =>
  require('../../../../harness/mocks/entitlement').entitlementStoreMock(),
);

const becomes = (state: UpdateState) =>
  act(async () => {
    mockState = state;
    mockListeners.forEach(listener => listener());
  });
const press = (name: string) => fireEvent.press(screen.getByRole('button', {name}));
beforeEach(() => {
  mockState = {phase: 'idle'};
  updatesAutoPreference.set(false);
  jest.clearAllMocks();
  jest.mocked(updatesHere).mockReturnValue('install');
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
});
afterEach(async () => {
  await act(async () => resetEntitlement());
});

it('goes from the question to the installer, one button at a time', async () => {
  await renderInApp(<UpdatesScreen />);
  expect(screen.getByText('You have Spent 3.1.0')).toBeOnTheScreen();
  await press('Check for updates');
  expect(askForUpdate).toHaveBeenCalledTimes(1);
  await becomes({phase: 'asking'});
  expect(screen.getByText('Asking GitHub…')).toBeOnTheScreen();
  await becomes({phase: 'found', version: '3.2.0'});
  expect(screen.getByText('Spent 3.2.0 is out')).toBeOnTheScreen();
  await press('See what is new');
  expect(Linking.openURL).toHaveBeenCalledWith('https://github.com/Noivkovceg/spent/releases/latest');
  await press('Download and install');
  expect(downloadUpdate).toHaveBeenCalledWith('3.2.0');
  await becomes({phase: 'loading', version: '3.2.0', share: 0.427});
  expect(screen.getByText('42%')).toBeOnTheScreen();
  await press('Stop');
  expect(stopUpdate).toHaveBeenCalledTimes(1);
  await becomes({phase: 'ready', version: '3.2.0'});
  await press('Install');
  expect(installUpdate).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByLabelText('Go back'));
  expect(goBack).toHaveBeenCalled();
});

it('says when this is the newest', async () => {
  mockState = {phase: 'newest'};
  await renderInApp(<UpdatesScreen />);
  expect(screen.getByText('This is the newest Spent')).toBeOnTheScreen();
});

it('says what went wrong, and tries the same thing again', async () => {
  mockState = {phase: 'trouble', why: 'offline', version: null};
  await renderInApp(<UpdatesScreen />);
  expect(screen.getByText(/a VPN has to be on/)).toBeOnTheScreen();
  await press('Try again');
  expect(askForUpdate).toHaveBeenCalledTimes(1);
  await becomes({phase: 'trouble', why: 'offline', version: '3.2.0'});
  expect(screen.getByText(/What came so far is kept/)).toBeOnTheScreen();
  await press('Try again');
  expect(downloadUpdate).toHaveBeenCalledWith('3.2.0');
  await becomes({phase: 'trouble', why: 'space', version: '3.2.0'});
  expect(screen.getByText(/not enough room/)).toBeOnTheScreen();
});

it('a copy that cannot be replaced is told so, and only shown the page', async () => {
  jest.mocked(updatesHere).mockReturnValue('page');
  mockState = {phase: 'found', version: '3.2.0'};
  await renderInApp(<UpdatesScreen />);
  expect(screen.getByText(/cannot replace it/)).toBeOnTheScreen();
  expect(screen.queryByRole('button', {name: 'Download and install'})).toBeNull();
  await press('Open its page');
  expect(Linking.openURL).toHaveBeenCalled();
});

it('looks by itself only once that is turned on', async () => {
  await renderInApp(<UpdatesScreen />);
  const toggle = screen.getByRole('switch');
  expect(toggle).not.toBeChecked();
  await fireEvent.press(toggle);
  expect(updatesAutoPreference.get()).toBe(true);
});

it('Settings leads to it and names a version that is out; "What leaves this device" says what GitHub sees', async () => {
  mockState = {phase: 'found', version: '3.2.0'};
  const settings = await renderInApp(<SettingsScreen />);
  await fireEvent.press(await screen.findByRole('button', {name: 'Updates, 3.2.0 is out'}));
  expect(navigate).toHaveBeenCalledWith('UpdatesScreen');
  await settings.unmount();
  await renderInApp(<WhatLeavesScreen />);
  expect(screen.getByText(/GitHub sees your internet address/)).toBeOnTheScreen();
});

it('a build without updates has no such row', async () => {
  jest.mocked(updatesHere).mockReturnValue('none');
  const settings = await renderInApp(<SettingsScreen />);
  expect(screen.queryByText('Updates')).toBeNull();
  await settings.unmount();
  await renderInApp(<WhatLeavesScreen />);
  expect(screen.queryByText(/GitHub/)).toBeNull();
});
