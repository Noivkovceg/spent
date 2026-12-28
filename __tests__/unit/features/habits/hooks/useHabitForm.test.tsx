/** Saving, archiving and deleting a habit from its form. Real services on LokiJS. */
import '../../../../../src/i18n';
import {act, waitFor} from '@testing-library/react-native';
import {useHabitForm} from '../../../../../src/features/habits/hooks/useHabitForm';
import {database} from '../../../../../src/data/database/database';
import {
  createHabit,
  getEntriesOfHabit,
  getHabitById,
  getHabits,
  setHabitEntry,
} from '../../../../../src/data/services/habitService';
import {goBack} from '../../../../../src/platform/navigationUtils';
import {remindersAskedPreference} from '../../../../../src/platform/proNotices';
import {requestReminderPermission} from '../../../../../src/pro/reminders';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {answerNextDialog, dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/pro/producers', () => ({rerunProducers: jest.fn(async () => undefined)}));
jest.mock('../../../../../src/pro/reminders', () => ({
  reminderPermission: jest.fn(async () => 'undetermined'),
  requestReminderPermission: jest.fn(async () => 'granted'),
}));
jest.mock('../../../../../src/ui/context/DialogContext', () => ({
  ...jest.requireActual('../../../../../src/ui/context/DialogContext'),
  ...require('../../../../harness/mocks/dialogs').dialogContextMock(),
}));

let seed: AccountsSeed;
beforeEach(async () => {
  seed = await seedAccounts();
  remindersAskedPreference.set(false);
  resetDialogs();
  jest.mocked(goBack).mockClear();
  jest.mocked(requestReminderPermission).mockClear();
});
afterEach(() => jest.restoreAllMocks());
const saved = async (over: object = {}) => {
  const habit = await getHabitById(await createHabit(seed.userId, {title: 'Read', color: '#123456', ...over}));
  if (!habit) {
    throw new Error('the habit just made is not there');
  }
  return habit;
};

it('saves a new one once, though Save is tapped twice, and asks for reminders only when it has one', async () => {
  const {result} = await renderHookInApp(() => useHabitForm(null));
  expect(result.current.problem).toBe('noTitle');
  await act(async () => result.current.save());
  expect(await getHabits(seed.userId)).toEqual([]);
  await act(async () => result.current.set({title: 'Walk', takesMinutes: '45'}));
  await act(async () => {
    await Promise.all([result.current.save(), result.current.save()]);
  });
  expect(await getHabits(seed.userId)).toMatchObject([{title: 'Walk', takesMinutes: 45, reminderMinute: null}]);
  expect(goBack).toHaveBeenCalledTimes(1);
  expect(requestReminderPermission).not.toHaveBeenCalled();

  const other = await renderHookInApp(() => useHabitForm(null));
  await act(async () => other.result.current.set({title: 'Read', reminderMinute: 1200}));
  await act(async () => other.result.current.save());
  expect(requestReminderPermission).toHaveBeenCalledTimes(1);
});

it('changes one, its category and kind with it, and keeps its days', async () => {
  const habit = await saved();
  await setHabitEntry(habit.id, '2026-11-01', {state: 'done', value: 1});
  const {result} = await renderHookInApp(() => useHabitForm(habit));
  await waitFor(() => expect(result.current.category.categories.length).toBeGreaterThan(0));
  const snacks = result.current.category.categories.find(({id}) => id === seed.snacks);
  await act(async () => {
    result.current.setKind('number');
    result.current.set({target: '2,5', unit: 'km', rhythm: 'week'});
    if (snacks) {
      result.current.category.toggle(snacks);
    }
  });
  await act(async () => result.current.save());
  expect(await getHabitById(habit.id)).toMatchObject({
    kind: 'number',
    target: 2.5,
    unit: 'km',
    perDays: 7,
    categoryId: seed.snacks,
    color: '#123456',
  });
  expect(await getEntriesOfHabit(habit.id)).toHaveLength(1);
});

it('puts one away and brings it back; deletes one with its days only when told so', async () => {
  const habit = await saved();
  const first = await renderHookInApp(() => useHabitForm(habit));
  await act(async () => first.result.current.archive());
  const away = await getHabitById(habit.id);
  expect(away?.archivedAt).not.toBeNull();
  const second = await renderHookInApp(() => useHabitForm(away));
  expect(second.result.current.archived).toBe(true);
  await act(async () => second.result.current.archive());
  expect((await getHabitById(habit.id))?.archivedAt).toBeNull();

  answerNextDialog(false);
  await act(async () => second.result.current.remove());
  expect(await getHabitById(habit.id)).not.toBeNull();
  answerNextDialog(true);
  await act(async () => second.result.current.remove());
  expect(await getHabitById(habit.id)).toBeNull();
  expect(goBack).toHaveBeenCalledTimes(3);
});

it('stays open and says so when nothing could be saved', async () => {
  const habit = await saved();
  const {result} = await renderHookInApp(() => useHabitForm(habit));
  jest.spyOn(database, 'write').mockRejectedValue(new Error('disk full'));
  await act(async () => result.current.save());
  await act(async () => result.current.archive());
  await act(async () => result.current.remove());
  expect(dialogsSaid().filter(said => said.includes("couldn't be saved"))).toHaveLength(3);
  expect(goBack).not.toHaveBeenCalled();
});

it('for a habit not made yet there is nothing to put away or delete', async () => {
  const {result} = await renderHookInApp(() => useHabitForm(null));
  await act(async () => result.current.archive());
  await act(async () => result.current.remove());
  expect(dialogsSaid()).toEqual([]);
  expect(goBack).not.toHaveBeenCalled();
});
