/** The rows of a backup's newer lists, before a restore writes them: what names something the file lacks, and doubles. */
import fs from 'node:fs';
import type {ExportData} from '../../../../../src/data/backup/export/format';
import {upgradeExportData} from '../../../../../src/data/backup/export/upgrader';
import {validateExportEnvelope} from '../../../../../src/data/backup/export/validate';
import {categoriesNamed, planRows} from '../../../../../src/data/backup/import/planRowsPlan';
import {fromRoot} from '../../../../harness/paths';

const file = (): ExportData => {
  const text = fs.readFileSync(fromRoot('__tests__', 'contract', 'fixtures', 'legacy', 'v10_screen_time.json'), 'utf8');
  const checked = validateExportEnvelope(JSON.parse(text));
  if (!checked.data) {
    throw new Error(checked.error ?? 'did not validate');
  }
  return upgradeExportData(checked.data);
};

it('a block or a goal without its habit or rule stays; a habit’s day without its habit goes', () => {
  const data = file();
  const plan = planRows({...data, habits: [], blockRules: []}, 1);
  expect(plan.blocks).toHaveLength(data.blocks.length);
  expect(plan.blocks.every(block => block.rule === undefined)).toBe(true);
  expect(plan.monthGoals).toHaveLength(data.monthGoals.length);
  expect(plan.monthGoals.every(goal => goal.habit === undefined)).toBe(true);
  expect(plan.habitEntries).toEqual([]);
});

it('one row a day, a month, a habit: the first of two counts', () => {
  const data = file();
  const twice = <T>(rows: readonly T[]): T[] => [...rows, ...rows];
  const plan = planRows(
    {
      ...data,
      screenDays: twice(data.screenDays),
      monthReviews: twice(data.monthReviews),
      habitEntries: twice(data.habitEntries),
    },
    1,
  );
  expect(plan.screenDays.map(({day}) => day)).toEqual(['2026-11-04', '2026-11-05', '2026-11-06']);
  expect(plan.monthReviews).toHaveLength(data.monthReviews.length);
  expect(plan.habitEntries).toHaveLength(planRows(data, 1).habitEntries.length);
});

it('a row with no times of its own gets the moment of the restore, and says which categories it names', () => {
  const data = file();
  const [day] = data.screenDays;
  const [rule] = data.blockRules;
  if (!day || !rule) {
    throw new Error('the sample lost its rows');
  }
  const plan = planRows(
    {
      ...data,
      screenDays: [{...day, createdAt: undefined, updatedAt: undefined}],
      blockRules: [{...rule, category: {name: 'Deep work'}}],
    },
    777,
  );
  expect(plan.screenDays[0]).toMatchObject({createdAt: 777, updatedAt: 777});
  expect(categoriesNamed(plan)).toContain('Deep work');
});
