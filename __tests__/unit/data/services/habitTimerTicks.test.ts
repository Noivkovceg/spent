/** Recorded time ticks the habits that go by it, and a correction of the time corrects the tick. Real services on LokiJS. */
import {database} from '../../../../src/data/database/database';
import {createHabit, getEntriesOfHabit, setHabitEntry} from '../../../../src/data/services/habitService';
import {tickFromTimers} from '../../../../src/data/services/habitTimerTicks';
import {
  createTimeEntry,
  deleteTimeEntry,
  startTimer,
  stopTimer,
  updateTimeEntry,
} from '../../../../src/data/services/timeService';
import {createUser} from '../../../../src/data/services/userService';

const TODAY = '2026-12-10' as const;
const at = (clock: string, day: string = TODAY) => new Date(`${day}T${clock}:00`).getTime();
const NOW = at('20:00');
let user: string;
let habit: string;
beforeEach(async () => {
  jest.useFakeTimers({now: NOW, doNotFake: ['setTimeout', 'setImmediate', 'nextTick', 'queueMicrotask']});
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  user = await createUser('Me', '');
  habit = await createHabit(user, {title: 'Read', color: '', timerBy: 'title', timerMinutes: 20});
});
afterEach(() => jest.useRealTimers());

const record = (from: string, to: string, day: string = TODAY) =>
  createTimeEntry(user, {title: 'Read', startAt: at(from, day), endAt: at(to, day)});
const said = async () => (await getEntriesOfHabit(habit)).map(({day, state, source}) => [day, state, source]);

it('ticks the day, and takes the tick back when the time is shortened or deleted', async () => {
  const entry = await record('08:00', '08:30');
  expect(await tickFromTimers(user, TODAY)).toBe(1);
  expect(await said()).toEqual([[TODAY, 'done', 'timer']]);
  expect(await tickFromTimers(user, TODAY)).toBe(0);
  await updateTimeEntry(entry, {endAt: at('08:10')});
  expect(await tickFromTimers(user, TODAY)).toBe(1);
  expect(await said()).toEqual([]);
  const other = await record('09:00', '09:20');
  await tickFromTimers(user, TODAY);
  await deleteTimeEntry(other);
  await tickFromTimers(user, TODAY);
  expect(await said()).toEqual([]);
});

it('never touches what was said by hand, and looks back a month only', async () => {
  await setHabitEntry(habit, TODAY, {state: 'missed', value: 0});
  await record('08:00', '08:30');
  await record('08:00', '08:30', '2026-11-10'); // 30 days before: the last day looked at
  await record('08:00', '08:30', '2026-11-09');
  expect(await tickFromTimers(user, TODAY)).toBe(1);
  expect(await said()).toEqual([
    ['2026-11-10', 'done', 'timer'],
    [TODAY, 'missed', 'hand'],
  ]);
});

it('of two timers running at once, whichever is stopped counts', async () => {
  const below = await startTimer(user, {title: 'Read'}, {startAt: at('19:00'), now: NOW});
  const above = await startTimer(user, {title: 'Tea'}, {startAt: at('19:30'), now: NOW, meanwhile: true});
  await stopTimer(user, at('19:40'), above);
  await tickFromTimers(user, TODAY);
  expect(await said()).toEqual([[TODAY, 'done', 'timer']]);
  // It ran for ten minutes only, it is corrected; and the other way about.
  await stopTimer(user, at('19:10'), below);
  await tickFromTimers(user, TODAY);
  expect(await said()).toEqual([]);
  const tea = await createHabit(user, {title: 'Tea', color: '', timerBy: 'title', timerMinutes: 10});
  await tickFromTimers(user, TODAY);
  expect(await getEntriesOfHabit(tea)).toMatchObject([{day: TODAY, source: 'timer'}]);
});

it('fills in the minutes of a habit with a number, and follows them', async () => {
  const minutes = await createHabit(user, {
    title: 'Walk',
    color: '',
    kind: 'number',
    target: 30,
    timerBy: 'title',
  });
  const entry = await createTimeEntry(user, {title: 'walk', startAt: at('08:00'), endAt: at('08:45')});
  await tickFromTimers(user, TODAY);
  expect(await getEntriesOfHabit(minutes)).toMatchObject([{value: 45}]);
  await updateTimeEntry(entry, {endAt: at('08:15')});
  await tickFromTimers(user, TODAY);
  expect(await getEntriesOfHabit(minutes)).toMatchObject([{value: 15}]);
});

it('does nothing when no habit goes by a timer', async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  const plain = await createHabit(user, {title: 'Read', color: ''});
  await record('08:00', '08:30');
  expect(await tickFromTimers(user, TODAY)).toBe(0);
  expect(await getEntriesOfHabit(plain)).toEqual([]);
});
