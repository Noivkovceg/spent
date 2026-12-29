/** What a new user has tried: an archived habit counts, and with all of them done the card is put away for good. */
import {act, waitFor} from '@testing-library/react-native';
import {useGettingStarted} from '../../../../../src/features/time/hooks/useGettingStarted';
import {createBlockRule} from '../../../../../src/data/services/blockService';
import {createExpense} from '../../../../../src/data/services/expenseService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {EVERY_DAY} from '../../../../../src/domain/weekdays';
import {gettingStartedHiddenPreference} from '../../../../../src/platform/gettingStarted';
import * as phone from '../../../../../src/data/screenTime';
import * as habits from '../../../../../src/data/services/habitService';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

beforeEach(() => gettingStartedHiddenPreference.set(false));
afterEach(() => jest.restoreAllMocks());

it('each step is done once there is one of it; the last puts the card away', async () => {
  const {userId, snacks} = await seedAccounts();
  jest.spyOn(habits, 'getHabits').mockResolvedValue([{}] as Awaited<ReturnType<typeof habits.getHabits>>);
  const {result} = await renderHookInApp(() => useGettingStarted());
  // No such log on this phone: nothing to allow.
  await waitFor(() =>
    expect(result.current.steps).toEqual({timed: false, spent: false, week: false, habit: true, phone: true}),
  );
  expect(habits.getHabits).toHaveBeenCalledWith(userId, true);
  await act(async () => {
    await createExpense(userId, 'Tea', 5, '', snacks, '2026-01-01T10:00:00');
    await createBlockRule(
      userId,
      {title: 'Sleep', categoryId: null, color: '', days: EVERY_DAY, startMinute: 1380, endMinute: 420},
      '2026-01-01',
    );
  });
  await waitFor(() => expect(result.current.steps).toMatchObject({timed: false, spent: true, week: true}));
  await act(async () => {
    const now = Date.now();
    await createTimeEntry(userId, {title: 'Walk', startAt: now - 3_600_000, endAt: now - 60_000});
  });
  await waitFor(() => expect(result.current.steps).toBeNull());
  expect(gettingStartedHiddenPreference.get()).toBe(true);
});

it('screen time is a step of its own where the phone can be asked, until it is allowed', async () => {
  await seedAccounts();
  jest.spyOn(phone, 'hasScreenTime').mockReturnValue(true);
  const allowed = jest.spyOn(phone, 'screenTimeAllowed').mockResolvedValue(false);
  const {result, unmount} = await renderHookInApp(() => useGettingStarted());
  await waitFor(() => expect(result.current.steps?.phone).toBe(false));
  await unmount();
  allowed.mockResolvedValue(true);
  const again = await renderHookInApp(() => useGettingStarted());
  await waitFor(() => expect(again.result.current.steps?.phone).toBe(true));
});
