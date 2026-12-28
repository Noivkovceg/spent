/** Asking the phone to show reminders: once, and what is said when it is refused. */
import '../../../../../src/i18n';
import {act} from '@testing-library/react-native';
import {useAskForReminders} from '../../../../../src/features/habits/hooks/useAskForReminders';
import {remindersAskedPreference} from '../../../../../src/platform/proNotices';
import {rerunProducers} from '../../../../../src/pro/producers';
import {reminderPermission, requestReminderPermission} from '../../../../../src/pro/reminders';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('../../../../../src/pro/producers', () => ({rerunProducers: jest.fn(async () => undefined)}));
jest.mock('../../../../../src/pro/reminders', () => ({
  reminderPermission: jest.fn(async () => 'denied'),
  requestReminderPermission: jest.fn(async () => 'granted'),
}));
jest.mock('../../../../../src/ui/context/DialogContext', () => ({
  ...jest.requireActual('../../../../../src/ui/context/DialogContext'),
  ...require('../../../../harness/mocks/dialogs').dialogContextMock(),
}));

beforeEach(() => {
  remindersAskedPreference.set(false);
  resetDialogs();
  jest.mocked(requestReminderPermission).mockClear();
  jest.mocked(rerunProducers).mockClear();
});
const ask = async () => {
  const {result} = await renderHookInApp(useAskForReminders);
  await act(async () => result.current());
};

it('asks once per install, and plans the reminders again after', async () => {
  await ask();
  await ask();
  expect(requestReminderPermission).toHaveBeenCalledTimes(1);
  expect(rerunProducers).toHaveBeenCalledTimes(1);
  expect(dialogsSaid()).toEqual([]);
});

it('does not ask where they are allowed already', async () => {
  jest.mocked(reminderPermission).mockResolvedValueOnce('granted');
  await ask();
  expect(requestReminderPermission).not.toHaveBeenCalled();
});

it('explains a refusal', async () => {
  jest.mocked(requestReminderPermission).mockResolvedValueOnce('denied');
  await ask();
  expect(dialogsSaid().join()).toContain('Reminders are off for Spent');
});
