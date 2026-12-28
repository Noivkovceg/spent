/**
 * What follows the habits while the app runs: recorded time ticks them, also what was recorded while the
 * app was closed, and every change to them plans the reminders again. Real services on LokiJS.
 */
import {AppState, type AppStateStatus} from 'react-native';
import {database} from '../../../../src/data/database/database';
import {createHabit, getEntriesOfHabit, setHabitEntry} from '../../../../src/data/services/habitService';
import {createTimeEntry, deleteTimeEntry, startTimer} from '../../../../src/data/services/timeService';
import {createUser} from '../../../../src/data/services/userService';
import {startHabitTicks} from '../../../../src/features/habits/habitTicks';
import {clearErrorLog, getErrorLog} from '../../../../src/platform/errorLog';
import {rerunProducers} from '../../../../src/pro/producers';

jest.mock('../../../../src/pro/producers', () => ({rerunProducers: jest.fn(async () => undefined)}));

const DAY = '2026-12-10' as const;
const at = (clock: string) => new Date(`${DAY}T${clock}:00`).getTime();
let user: string;
let habit: string;
let stop: () => void = () => undefined;
let listeners: Array<(state: AppStateStatus) => void> = [];
beforeEach(async () => {
  jest.useFakeTimers({now: at('20:00'), advanceTimers: true});
  listeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.push(listener);
    return {remove: () => undefined};
  });
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  user = await createUser('Me', '');
  habit = await createHabit(user, {title: 'Read', color: '', timerBy: 'title', timerMinutes: 20});
  jest.mocked(rerunProducers).mockClear();
  clearErrorLog();
});
afterEach(() => {
  stop();
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const settle = async () => {
  await jest.advanceTimersByTimeAsync(1500);
  await jest.advanceTimersByTimeAsync(1500);
};
const record = () => createTimeEntry(user, {title: 'Read', startAt: at('08:00'), endAt: at('08:30')});

it('ticks what was timed while the app was closed, then follows every change of the time', async () => {
  const entry = await record();
  stop = startHabitTicks();
  await settle();
  expect(await getEntriesOfHabit(habit)).toMatchObject([{day: DAY, source: 'timer'}]);
  await deleteTimeEntry(entry);
  await settle();
  expect(await getEntriesOfHabit(habit)).toEqual([]);
});

it('looks again when the app comes back', async () => {
  stop = startHabitTicks();
  await settle();
  await startTimer(user, {title: 'Read'}, {startAt: at('19:50')});
  await settle();
  expect(await getEntriesOfHabit(habit)).toEqual([]);
  jest.setSystemTime(at('20:15'));
  listeners.forEach(listener => listener('active'));
  await settle();
  expect(await getEntriesOfHabit(habit)).toHaveLength(1);
});

it('plans the reminders again after a tick, once for a burst, and not at the start', async () => {
  stop = startHabitTicks();
  await settle();
  expect(rerunProducers).not.toHaveBeenCalled();
  await setHabitEntry(habit, DAY, {state: 'done', value: 1});
  await setHabitEntry(habit, '2026-12-09', {state: 'done', value: 1});
  await settle();
  expect(rerunProducers).toHaveBeenCalledTimes(1);
  jest.mocked(rerunProducers).mockRejectedValueOnce(new Error('no alarms'));
  await setHabitEntry(habit, '2026-12-08', {state: 'done', value: 1});
  await settle();
  expect(getErrorLog()).toHaveLength(1);
});

it('does nothing once stopped, nor without a user', async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  stop = startHabitTicks();
  await settle();
  stop();
  await createHabit('u1', {title: 'Read', color: ''});
  await settle();
  expect(rerunProducers).not.toHaveBeenCalled();
  expect(getErrorLog()).toEqual([]);
});
