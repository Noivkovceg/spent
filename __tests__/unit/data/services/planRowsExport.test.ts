/** The v8, v10 and v11 lists of a backup (blocks, habits, goals, reviews, screen time, the diary), written out and read back in. */
import fs from 'node:fs';
import {database} from '../../../../src/data/database/database';
import {getAllData} from '../../../../src/data/services/getService';
import {importAllData} from '../../../../src/data/services/importService';
import {validateExportEnvelope} from '../../../../src/data/backup/export/validate';
import {upgradeExportData} from '../../../../src/data/backup/export/upgrader';
import {fromRoot} from '../../../harness/paths';

const SAMPLE = fromRoot('__tests__', 'contract', 'fixtures', 'legacy', 'v12_app_times.json');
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

it.each([
  'tasks',
  'blockRules',
  'blocks',
  'habits',
  'habitEntries',
  'timeGoals',
  'monthGoals',
  'monthReviews',
  'screenDays',
  'diaryEntries',
])('writes %s as the file they came from held them', async list => {
  const file = sample();
  await restore(file);
  const written = JSON.parse(JSON.stringify(await getAllData())) as Record<string, unknown[]>;
  expect(written[list]).toEqual(file.data[list]);
});

it('a day of a habit that is gone is left out', async () => {
  await restore(sample());
  const [habit] = await database.get('habits').query().fetch();
  await database.write(async () => {
    await habit?.destroyPermanently();
  });
  const written = await getAllData();
  expect(written?.habits).toHaveLength(1);
  expect(written?.habitEntries?.every(entry => entry.habit === 'h1')).toBe(true);
  expect((written?.habitEntries ?? []).length).toBeLessThan(3);
});
