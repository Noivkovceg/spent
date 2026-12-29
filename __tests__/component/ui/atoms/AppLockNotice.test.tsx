/** The app's lock went off by itself, because the phone has none any more: said once, and kept until it was read. */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {AppLockNotice} from '../../../../src/ui/atoms/AppLockNotice';
import {appLockDroppedPreference} from '../../../../src/platform/appLockPreference';
import '../../../../src/i18n';
import {renderInApp} from '../../../harness/render';

it('says so until it was read, then never again', async () => {
  const {unmount} = await renderInApp(<AppLockNotice />);
  expect(screen.queryByText(/no longer has a screen lock/)).toBeNull();
  await act(async () => appLockDroppedPreference.set(true));
  expect(screen.getByText(/no longer has a screen lock/)).toBeOnTheScreen();
  // The app was closed before anybody read it.
  await unmount();
  expect(appLockDroppedPreference.get()).toBe(true);
  await renderInApp(<AppLockNotice />);
  await fireEvent.press(screen.getByRole('button', {name: 'OK'}));
  expect(appLockDroppedPreference.get()).toBe(false);
});
