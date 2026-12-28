/** Habits from Loop put in beside those that are here. Real services on LokiJS. */
import {database} from '../../../../src/data/database/database';
import type {LoopHabit} from '../../../../src/data/backup/loop/loopHabits';
import {bringHabits} from '../../../../src/data/services/habitImport';
import {createHabit, getEntriesOfHabit, getHabits, setHabitEntry} from '../../../../src/data/services/habitService';
import {EVERY_DAY} from '../../../../src/domain/weekdays';

beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});
const loop = (title: string, over: Partial<LoopHabit> = {}): LoopHabit => ({
  fields: {
    title,
    question: '',
    note: '',
    kind: 'yesNo',
    unit: '',
    target: 1,
    targetKind: 'atLeast',
    times: 1,
    perDays: 1,
    color: '#4588BB',
    reminderMinute: null,
    reminderDays: EVERY_DAY,
  },
  archived: false,
  days: [
    {day: '2026-12-01', state: 'done', value: 1, note: ''},
    {day: '2026-12-02', state: 'skipped', value: 0, note: 'Ill'},
  ],
  ...over,
});

it('makes the habits after those here, with their days, and puts away what was put away', async () => {
  await createHabit('u1', {title: 'Walk', color: ''});
  const found = [loop('Read'), loop('Old one', {archived: true, days: []})];
  expect(await bringHabits('u1', found, 5)).toEqual({habits: 2, days: 2});
  const habits = await getHabits('u1', true);
  expect(habits.map(({title, archivedAt}) => [title, archivedAt])).toEqual([
    ['Walk', null],
    ['Read', null],
    ['Old one', 5],
  ]);
  expect(habits[1]).toMatchObject({timerBy: 'none', categoryId: null, icon: null, takesMinutes: 0});
  expect(await getEntriesOfHabit(habits[1]?.id ?? '')).toMatchObject([
    {day: '2026-12-01', state: 'done', source: 'import'},
    {day: '2026-12-02', state: 'skipped', source: 'import', note: 'Ill'},
  ]);
});

it('the same file again changes nothing; a newer one adds only what is new', async () => {
  await bringHabits('u1', [loop('Read')]);
  expect(await bringHabits('u1', [loop('Read')])).toEqual({habits: 0, days: 0});
  const later = loop('read', {
    days: [
      {day: '2026-12-01', state: 'missed', value: 0, note: ''},
      {day: '2026-12-02', state: 'skipped', value: 0, note: 'Ill'},
      {day: '2026-12-03', state: 'done', value: 1, note: ''},
    ],
  });
  expect(await bringHabits('u1', [later])).toEqual({habits: 0, days: 2});
  const [habit] = await getHabits('u1');
  expect((await getEntriesOfHabit(habit?.id ?? '')).map(({state}) => state)).toEqual(['missed', 'skipped', 'done']);
});

it('what was said here stays, and the habit keeps its own settings', async () => {
  const id = await createHabit('u1', {title: 'Read', color: '#111111', times: 3, perDays: 7});
  await setHabitEntry(id, '2026-12-01', {state: 'missed', value: 0});
  expect(await bringHabits('u1', [loop('Read')])).toEqual({habits: 0, days: 1});
  expect((await getHabits('u1'))[0]).toMatchObject({color: '#111111', times: 3});
  expect((await getEntriesOfHabit(id)).map(({state, source}) => [state, source])).toEqual([
    ['missed', 'hand'],
    ['skipped', 'import'],
  ]);
});

it('two habits of one name stay two, however often they are brought in', async () => {
  const twins = [loop('Read'), loop('Read', {days: [{day: '2026-11-01', state: 'done', value: 1, note: ''}]})];
  await bringHabits('u1', twins);
  expect(await bringHabits('u1', twins)).toEqual({habits: 0, days: 0});
  const counts = await Promise.all((await getHabits('u1')).map(async ({id}) => (await getEntriesOfHabit(id)).length));
  expect(counts).toEqual([2, 1]);
});

it('changes nothing at all when the writing fails', async () => {
  const batch = jest.spyOn(database, 'batch').mockRejectedValueOnce(new Error('disk full'));
  await expect(bringHabits('u1', [loop('Read')])).rejects.toThrow('disk full');
  batch.mockRestore();
  expect(await getHabits('u1', true)).toEqual([]);
});
