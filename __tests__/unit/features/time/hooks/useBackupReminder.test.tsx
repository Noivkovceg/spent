/**
 * When Today's card about backup shows (Spent): counted for once a day at most, quiet for 30 days after a
 * "Not now" or a backup file, and for good after the third "Not now". The rule is domain/backupReminder.
 */
import {act} from '@testing-library/react-native';
import {useBackupReminder} from '../../../../../src/features/time/hooks/useBackupReminder';
import {countRecordsUpTo} from '../../../../../src/data/services/recordCount';
import {autoBackupLastAtPreference, savedBackupAtPreference} from '../../../../../src/platform/backupPreferences';
import {
  backupReminderNotNowOnPreference,
  backupReminderNotNowTimesPreference,
} from '../../../../../src/platform/backupReminder';
import {reloadAllPreferences} from '../../../../../src/platform/mmkvPreference';
import {StorageService} from '../../../../../src/platform/storage';
import {resetEntitlement, setEntitlement} from '../../../../harness/mocks/entitlement';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('../../../../../src/pro/entitlementStore', () =>
  require('../../../../harness/mocks/entitlement').entitlementStoreMock(),
);
jest.mock('../../../../../src/data/services/recordCount', () => ({countRecordsUpTo: jest.fn(async () => 30)}));

const count = jest.mocked(countRecordsUpTo);
const DAY = 86_400_000;
const at = new Date('2026-11-06T12:00:00').getTime();

beforeEach(async () => {
  jest.useFakeTimers({now: at, advanceTimers: true});
  StorageService.getAllKeys().forEach(key => StorageService.removeItemSync(key));
  reloadAllPreferences();
  count.mockClear().mockResolvedValue(30);
  await act(async () => setEntitlement({state: 'subscribed'}));
});
afterEach(async () => {
  await act(async () => resetEntitlement());
  jest.useRealTimers();
});

/** Today opened anew, so many days after the first time. */
const open = async (days = 0) => {
  jest.setSystemTime(at + days * DAY);
  const page = await renderHookInApp(useBackupReminder);
  await act(async () => jest.advanceTimersByTimeAsync(50));
  return page;
};
/** The same, only to see whether it shows. */
const shows = async (days = 0): Promise<boolean> => {
  const {result, unmount} = await open(days);
  const {shown} = result.current;
  await unmount();
  return shown;
};

it('with fewer than 30 records it counts again only the next day; with enough, never again', async () => {
  count.mockResolvedValue(29);
  expect(await shows()).toBe(false);
  expect(await shows(0.1)).toBe(false);
  expect(count).toHaveBeenCalledTimes(1);
  count.mockResolvedValue(30);
  expect(await shows(1)).toBe(true);
  expect(await shows(2)).toBe(true);
  expect(count.mock.calls).toEqual([[30], [30]]);
});

it('"Not now" keeps it quiet for 30 days, and the third one for good', async () => {
  for (const [day, times] of [
    [0, 1],
    [30, 2],
    [60, 3],
  ] as const) {
    const {result, unmount} = await open(day);
    expect(result.current.shown).toBe(true);
    await act(async () => result.current.notNow());
    expect(result.current.shown).toBe(false);
    expect(backupReminderNotNowTimesPreference.get()).toBe(times);
    await unmount();
    expect(await shows(day + 29)).toBe(false);
  }
  expect(backupReminderNotNowOnPreference.get()).toBe('2027-01-05');
  expect(await shows(1000)).toBe(false);
});

it.each([
  ['by itself, before it was turned off', autoBackupLastAtPreference],
  ['by hand, from Settings', savedBackupAtPreference],
])('is quiet for 30 days after a file made %s, without counting', async (_how, made) => {
  made.set(at - 29 * DAY);
  expect(await shows()).toBe(false);
  expect(count).not.toHaveBeenCalled();
  expect(await shows(1)).toBe(true);
});

it('says nothing where automatic backup cannot be turned on', async () => {
  await act(async () => resetEntitlement());
  expect(await shows()).toBe(false);
  expect(count).not.toHaveBeenCalled();
});
