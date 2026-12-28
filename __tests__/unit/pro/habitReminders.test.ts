/**
 * The habits' reminders: at each one's time on its weekdays, not for a day that is done, with what the
 * notification opens and ticks. Real services on LokiJS, the app's real English.
 */
import {database} from '../../../src/data/database/database';
import {readHabitActions, removeHabitActions} from '../../../src/data/habitWidget';
import {createHabit, setHabitArchived, setHabitEntry} from '../../../src/data/services/habitService';
import {habitReminders} from '../../../src/pro/habitReminders';
import {bitOf} from '../../../src/domain/weekdays';
import '../../../src/i18n';

jest.mock('../../../src/data/habitWidget', () => ({
  readHabitActions: jest.fn(() => '[]'),
  removeHabitActions: jest.fn(),
}));

const at = (day: string, clock: string) => new Date(`${day}T${clock}:00`).getTime();
/** A Wednesday. */
const TODAY = '2026-12-02' as const;
const NOW = at(TODAY, '12:00');
beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});

it('come every day at their time for two weeks, soonest first, and say the habit’s own question', async () => {
  const read = await createHabit('u1', {title: 'Read', color: '', question: 'Did you read?', reminderMinute: 21 * 60});
  await createHabit('u1', {title: 'Walk', color: '', reminderMinute: 8 * 60 + 30});
  await createHabit('u1', {title: 'Quiet', color: ''});
  const reminders = await habitReminders('u1', NOW);
  // Today's half past eight is gone by.
  expect(reminders).toHaveLength(14 + 13);
  expect(reminders[0]).toEqual({
    id: `habit:${read}:${TODAY}`,
    title: 'Read',
    body: 'Did you read?',
    fireAtMs: at(TODAY, '21:00'),
    link: `zero://habit?habitId=${read}`,
    habit: {id: read, day: TODAY, done: 'Done'},
  });
  expect(reminders[1]).toMatchObject({
    title: 'Walk',
    body: 'Did you do it today?',
    fireAtMs: at('2026-12-03', '08:30'),
  });
});

it('are none without a habit that asks for one', async () => {
  await createHabit('u1', {title: 'Quiet', color: ''});
  expect(await habitReminders('u1', NOW)).toEqual([]);
});

it('come only on their weekdays, and not for one that is archived', async () => {
  await createHabit('u1', {title: 'Swim', color: '', reminderMinute: 1080, reminderDays: bitOf(1) + bitOf(5)});
  const old = await createHabit('u1', {title: 'Old', color: '', reminderMinute: 1080});
  await setHabitArchived(old, true);
  expect((await habitReminders('u1', NOW)).map(({fireAtMs}) => fireAtMs)).toEqual(
    ['2026-12-04', '2026-12-07', '2026-12-11', '2026-12-14'].map(day => at(day, '18:00')),
  );
});

it('not on a day that is ticked, nor while a weekly habit has been done often enough', async () => {
  const daily = await createHabit('u1', {title: 'Read', color: '', reminderMinute: 1200});
  await setHabitEntry(daily, TODAY, {state: 'done', value: 1});
  const weekly = await createHabit('u1', {title: 'Tidy', color: '', times: 1, perDays: 7, reminderMinute: 1200});
  await setHabitEntry(weekly, '2026-12-01', {state: 'done', value: 1});
  const reminders = await habitReminders('u1', NOW);
  expect(reminders.find(({title}) => title === 'Read')?.fireAtMs).toBe(at('2026-12-03', '20:00'));
  expect(reminders.find(({title}) => title === 'Tidy')?.fireAtMs).toBe(at('2026-12-08', '20:00'));
});

it('a habit with a number has no Done button: how much has to be said', async () => {
  await createHabit('u1', {title: 'Pages', color: '', kind: 'number', target: 20, reminderMinute: 1200});
  expect((await habitReminders('u1', NOW))[0]).not.toHaveProperty('habit');
});

it('counts what was ticked on the home screen first', async () => {
  const read = await createHabit('u1', {title: 'Read', color: '', reminderMinute: 1200});
  jest.mocked(readHabitActions).mockReturnValueOnce(JSON.stringify([{id: 'a', habitId: read, day: TODAY, done: true}]));
  expect((await habitReminders('u1', NOW))[0]?.fireAtMs).toBe(at('2026-12-03', '20:00'));
  expect(removeHabitActions).toHaveBeenCalledWith(['a']);
});
