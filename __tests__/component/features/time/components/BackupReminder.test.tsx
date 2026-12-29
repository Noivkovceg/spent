/**
 * Today's card about records that are only on this phone (Spent): its two answers, and that it goes by
 * itself once there is a backup. When it shows is hooks/useBackupReminder's.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {BackupReminder} from '../../../../../src/features/time/components/BackupReminder';
import {autoBackupOnPreference, autoBackupStatusPreference} from '../../../../../src/platform/backupPreferences';
import {
  backupReminderEnoughPreference,
  backupReminderNotNowOnPreference,
  backupReminderNotNowTimesPreference,
} from '../../../../../src/platform/backupReminder';
import {AutoBackupBanner} from '../../../../../src/ui/atoms/AutoBackupBanner';
import '../../../../../src/i18n';
import {resetEntitlement, setEntitlement} from '../../../../harness/mocks/entitlement';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/pro/entitlementStore', () =>
  require('../../../../harness/mocks/entitlement').entitlementStoreMock(),
);

const turnOn = jest.fn();
beforeEach(async () => {
  turnOn.mockClear();
  autoBackupOnPreference.set(false);
  autoBackupStatusPreference.set('none');
  backupReminderNotNowTimesPreference.set(0);
  backupReminderNotNowOnPreference.set(null);
  backupReminderEnoughPreference.set(true);
  await act(async () => setEntitlement({state: 'subscribed'}));
});
afterEach(async () => {
  await act(async () => resetEntitlement());
});

const card = () => screen.queryByText('Everything is only on this phone');

it('opens the backup page, and stays until the backup is on', async () => {
  await renderInApp(<BackupReminder onTurnOn={turnOn} />);
  expect(card()).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', {name: 'Turn on backup'}));
  expect(turnOn).toHaveBeenCalledTimes(1);
  expect(card()).toBeOnTheScreen();
  await act(async () => autoBackupOnPreference.set(true));
  expect(card()).toBeNull();
});

it('"Not now" puts it away at once', async () => {
  await renderInApp(<BackupReminder onTurnOn={turnOn} />);
  await fireEvent.press(screen.getByRole('button', {name: 'Not now'}));
  expect(card()).toBeNull();
  expect(turnOn).not.toHaveBeenCalled();
  expect(backupReminderNotNowTimesPreference.get()).toBe(1);
});

it('never stands beside the line about a backup that fails', async () => {
  autoBackupStatusPreference.set('failed');
  await renderInApp(
    <>
      <AutoBackupBanner onPress={jest.fn()} />
      <BackupReminder onTurnOn={turnOn} />
    </>,
  );
  expect(card()).toBeOnTheScreen();
  expect(screen.queryByText('Your automatic backup is not working.')).toBeNull();
  await act(async () => autoBackupOnPreference.set(true));
  expect(card()).toBeNull();
  expect(screen.getByText('Your automatic backup is not working.')).toBeOnTheScreen();
});
