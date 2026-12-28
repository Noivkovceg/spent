/** Habits (schema v8), on a real (LokiJS) database. */
import {database} from '../../../../src/data/database/database';
import {
  clearHabitEntry,
  createHabit,
  deleteHabit,
  getEntriesOfHabit,
  getHabitById,
  getHabitEntries,
  getHabitEntry,
  getHabits,
  putBackHabitEntry,
  reorderHabits,
  setHabitArchived,
  setHabitEntry,
  updateHabit,
} from '../../../../src/data/services/habitService';
import {createMonthGoal, getMonthGoals} from '../../../../src/data/services/goalService';

const DAY = '2026-12-02' as const;
beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});

it('needs only a name: then it is a yes or no, every day, with no reminder', async () => {
  const id = await createHabit('u1', {title: ' Read ', color: '#557733'});
  expect(await getHabitById(id)).toMatchObject({
    title: 'Read',
    kind: 'yesNo',
    times: 1,
    perDays: 1,
    reminderMinute: null,
    timerBy: 'none',
    archivedAt: null,
  });
  await expect(createHabit('u1', {title: ' ', color: '#557733'})).rejects.toMatchObject({rule: 'noTitle'});
  await expect(createHabit('u1', {title: 'x', color: '#557733', times: 0})).rejects.toMatchObject({rule: 'notANumber'});
});

it('keeps the order given, and puts one away without losing its days', async () => {
  const [a, b] = [await createHabit('u1', {title: 'A', color: ''}), await createHabit('u1', {title: 'B', color: ''})];
  await reorderHabits([b, a]);
  expect((await getHabits('u1')).map(habit => habit.title)).toEqual(['B', 'A']);
  await setHabitEntry(b, DAY, {state: 'done', value: 1});
  await setHabitArchived(b, true, 5);
  expect((await getHabits('u1')).map(habit => habit.title)).toEqual(['A']);
  expect((await getHabits('u1', true)).map(habit => habit.archivedAt)).toEqual([5, null]);
  expect(await getEntriesOfHabit(b)).toHaveLength(1);
});

it('has one entry a day, and a timer never overwrites what was said by hand', async () => {
  const id = await createHabit('u1', {title: 'Read', color: ''});
  expect(await setHabitEntry(id, DAY, {state: 'done', value: 1, source: 'timer'})).toBe(true);
  expect(await setHabitEntry(id, DAY, {state: 'missed', value: 0})).toBe(true);
  expect(await setHabitEntry(id, DAY, {state: 'done', value: 1, source: 'timer'})).toBe(false);
  expect(await getHabitEntries('u1', DAY, DAY)).toMatchObject([{state: 'missed', source: 'hand'}]);
  // A timer takes back only its own tick.
  await clearHabitEntry(id, DAY, 'timer');
  expect(await getEntriesOfHabit(id)).toHaveLength(1);
  await clearHabitEntry(id, DAY);
  expect(await getEntriesOfHabit(id)).toEqual([]);
});

it('deleted, it takes its days along; a month’s goal about it stays as its words', async () => {
  const id = await createHabit('u1', {title: 'Read', color: ''});
  await setHabitEntry(id, DAY, {state: 'done', value: 1});
  await createMonthGoal('u1', '2026-12', {
    kind: 'habit',
    direction: 'atLeast',
    title: 'Read more',
    categoryId: null,
    habitId: id,
    target: 80,
    baseline: 0,
  });
  await deleteHabit(id);
  expect(await getHabitEntries('u1', DAY, DAY)).toEqual([]);
  expect(await getMonthGoals('u1', '2026-12')).toMatchObject([{title: 'Read more', kind: 'words', habitId: null}]);
});

it('changes only what is given, and never into a habit that makes no sense', async () => {
  const id = await createHabit('u1', {title: 'Read', color: '#557733', times: 3, perDays: 7});
  await updateHabit(id, {title: ' Read more ', reminderMinute: 480});
  expect(await getHabitById(id)).toMatchObject({title: 'Read more', reminderMinute: 480, times: 3, color: '#557733'});
  await updateHabit(id, {});
  await expect(updateHabit(id, {title: ' '})).rejects.toMatchObject({rule: 'noTitle'});
  expect(await getHabitById(id)).toMatchObject({title: 'Read more'});
});

it('puts a day back as it was, whoever had said it', async () => {
  const id = await createHabit('u1', {title: 'Read', color: ''});
  await setHabitEntry(id, DAY, {state: 'done', value: 1, source: 'timer', note: 'On the train'});
  const was = await getHabitEntry(id, DAY);
  await setHabitEntry(id, DAY, {state: 'missed', value: 0});
  await putBackHabitEntry(id, DAY, was);
  expect(await getEntriesOfHabit(id)).toMatchObject([{state: 'done', source: 'timer', note: 'On the train'}]);
  await putBackHabitEntry(id, DAY, null);
  expect(await getEntriesOfHabit(id)).toEqual([]);
});
