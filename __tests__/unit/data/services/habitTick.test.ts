/** Ticking by hand, taking it back, and putting a day back as it was. Real services on LokiJS. */
import {database} from '../../../../src/data/database/database';
import {
  createHabit,
  getEntriesOfHabit,
  getHabitEntry,
  putBackHabitEntry,
  setHabitEntry,
} from '../../../../src/data/services/habitService';
import {tickHabit} from '../../../../src/data/services/habitTick';

const DAY = '2026-12-02' as const;
let habit: string;
beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  habit = await createHabit('u1', {title: 'Read', color: ''});
});

it('ticks and unticks a day; doing it twice changes nothing', async () => {
  expect(await tickHabit(habit, DAY, false)).toBeNull();
  expect(await tickHabit(habit, DAY, true)).toBeNull();
  expect(await tickHabit(habit, DAY, true)).toMatchObject({state: 'done'});
  expect(await getEntriesOfHabit(habit)).toMatchObject([{day: DAY, state: 'done', value: 1, source: 'hand'}]);
  await tickHabit(habit, DAY, false);
  expect(await getEntriesOfHabit(habit)).toEqual([]);
});

it('keeps the note of a day that is unticked, and stands against the timer that ticked it', async () => {
  await setHabitEntry(habit, DAY, {state: 'done', value: 1, note: 'In the train'});
  await tickHabit(habit, DAY, false);
  expect(await getHabitEntry(habit, DAY)).toMatchObject({state: 'missed', value: 0, note: 'In the train'});
  await setHabitEntry(habit, '2026-12-03', {state: 'done', value: 1, source: 'timer'});
  await tickHabit(habit, '2026-12-03', false);
  expect(await setHabitEntry(habit, '2026-12-03', {state: 'done', value: 1, source: 'timer'})).toBe(false);
});

it('undo puts the day back as it was, whoever had said it, and only that day', async () => {
  await setHabitEntry(habit, '2026-12-01', {state: 'skipped', value: 0});
  await setHabitEntry(habit, DAY, {state: 'done', value: 1, source: 'timer', note: 'x'});
  const was = await tickHabit(habit, DAY, false);
  await putBackHabitEntry(habit, DAY, was);
  expect(await getHabitEntry(habit, DAY)).toMatchObject({state: 'done', value: 1, source: 'timer', note: 'x'});
  await putBackHabitEntry(habit, DAY, null);
  expect(await getHabitEntry(habit, DAY)).toBeNull();
  expect(await getEntriesOfHabit(habit)).toHaveLength(1);
});
