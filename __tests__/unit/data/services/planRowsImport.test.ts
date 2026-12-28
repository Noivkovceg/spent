/** The v8 lists of a backup (blocks, habits, goals, reviews), written out and read back in. */
import fs from 'node:fs';
import {database} from '../../../../src/data/database/database';
import {importAllData} from '../../../../src/data/services/importService';
import {validateExportEnvelope} from '../../../../src/data/backup/export/validate';
import {upgradeExportData} from '../../../../src/data/backup/export/upgrader';
import {fromRoot} from '../../../harness/paths';

const SAMPLE = fromRoot('__tests__', 'contract', 'fixtures', 'legacy', 'v8_plans.json');
const sample = () => JSON.parse(fs.readFileSync(SAMPLE, 'utf8')) as {data: Record<string, unknown[]>};
const restore = async (file: unknown) => {
  const checked = validateExportEnvelope(file);
  if (!checked.data) {
    throw new Error(checked.error ?? 'did not validate');
  }
  await importAllData(upgradeExportData(checked.data));
};
beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});

/** A table's rows by title (or month, or day), each with the raw columns. */
const rowsOf = async (table: string) =>
  (await database.get(table).query().unsafeFetchRaw()) as Record<string, unknown>[];
const named = async (table: string, title: string) => (await rowsOf(table)).find(row => row['title'] === title);

it('ties each row to the rows made with it', async () => {
  await restore(sample());
  const [work, read, form, papers] = [
    await named('block_rules', 'Work'),
    await named('habits', 'Read'),
    await named('tasks', 'Print the form'),
    await named('tasks', 'Tax papers'),
  ];
  expect((await named('blocks', 'Work'))?.['rule_id']).toBe(work?.['id']);
  expect((await named('blocks', 'Trip'))?.['rule_id']).toBeNull();
  expect((await named('month_goals', 'Read'))?.['habit_id']).toBe(read?.['id']);
  expect((await rowsOf('habit_entries')).filter(entry => entry['habit_id'] === read?.['id'])).toHaveLength(2);
  expect(form?.['parent_id']).toBe(papers?.['id']);
  const food = await rowsOf('categories').then(rows => rows.find(row => row['name'] === 'Food'));
  expect(read?.['category_id']).toBe(food?.['id']);
});

it('a day, a goal or a step naming something the file does not hold is not tied to a stranger', async () => {
  const file = sample();
  (file.data['habitEntries'] as {habit: string}[])[0]!.habit = 'h9';
  (file.data['monthGoals'] as {habit?: string}[])[1]!.habit = 'h9';
  (file.data['blocks'] as {rule?: string}[])[0]!.rule = 'b9';
  await restore(file);
  const habits = new Set((await rowsOf('habits')).map(habit => habit['id']));
  expect((await rowsOf('habit_entries')).every(entry => habits.has(entry['habit_id']))).toBe(true);
  expect((await named('month_goals', 'Read'))?.['habit_id'] ?? null).toBeNull();
  expect((await named('blocks', 'Work'))?.['rule_id'] ?? null).toBeNull();
});
