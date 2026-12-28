/** Asking to show reminders (Spent, stage 4): once, when the first one is saved, and never a second time. */
import {act} from '@testing-library/react-native';
import {useAskForReminders} from '../../../../src/ui/hooks/useAskForReminders';
import {remindersAskedPreference} from '../../../../src/platform/proNotices';
import {reminderPermission, requestReminderPermission} from '../../../../src/pro/reminders';
import {dialogsSaid, resetDialogs} from '../../../harness/mocks/dialogs';
import {renderHookInApp} from '../../../harness/render';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));
jest.mock('../../../../src/ui/context/DialogContext', () =>
  require('../../../harness/mocks/dialogs').dialogContextMock(),
);
jest.mock('../../../../src/pro/reminders', () => ({
  ...jest.requireActual('../../../../src/pro/reminders'),
  reminderPermission: jest.fn(),
  requestReminderPermission: jest.fn(),
}));

beforeEach(() => {
  resetDialogs();
  remindersAskedPreference.set(false);
  jest.mocked(reminderPermission).mockResolvedValue('undetermined');
  jest.mocked(requestReminderPermission).mockReset().mockResolvedValue('granted');
});
const ask = async () => {
  const {result} = await renderHookInApp(() => useAskForReminders());
  await act(() => result.current());
};

it('asks the first time, and says nothing when it is allowed', async () => {
  await ask();
  await ask();
  expect(requestReminderPermission).toHaveBeenCalledTimes(1);
  expect(dialogsSaid()).toEqual([]);
});

it('says once what a refusal means', async () => {
  jest.mocked(requestReminderPermission).mockResolvedValue('denied');
  await ask();
  await ask();
  expect(dialogsSaid()).toEqual(['info: tasks.permissionOff']);
});

it('does not ask where it is already allowed', async () => {
  jest.mocked(reminderPermission).mockResolvedValue('granted');
  await ask();
  expect(requestReminderPermission).not.toHaveBeenCalled();
  expect(remindersAskedPreference.get()).toBe(false);
});
