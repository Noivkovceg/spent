/** Time blocks (schema v8), on a real (LokiJS) database: the past keeps its blocks whatever the schedule becomes. */
import {database} from '../../../../src/data/database/database';
import {createCategory} from '../../../../src/data/services/categoryService';
import {
  correctBlock,
  createBlock,
  createBlockRule,
  deleteBlock,
  endBlockRule,
  getBlockRules,
  getBlocks,
  updateBlock,
  updateBlockRule,
} from '../../../../src/data/services/blockService';
import {placeBlocks} from '../../../../src/domain/blocks';
import {EVERY_DAY} from '../../../../src/domain/weekdays';
import type {IsoDay} from '../../../../src/domain/types';

const WORK = {title: 'Work', categoryId: null, color: '#335577', days: EVERY_DAY, startMinute: 540, endMinute: 1080};
const at = (day: IsoDay, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const starts = async (days: IsoDay[]): Promise<string[]> =>
  placeBlocks(
    await getBlockRules('u1'),
    await getBlocks('u1', days[0] ?? '2026-12-01', days[days.length - 1] ?? '2026-12-01'),
    days,
  ).map(one => `${one.day} ${new Date(one.start).toTimeString().slice(0, 5)}`);

beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});

it('a change of the schedule starts today; the days behind it stay as they were', async () => {
  const old = await createBlockRule('u1', WORK, '2026-12-01');
  await correctBlock(old, '2026-12-12', {startAt: at('2026-12-12', '11:00'), endAt: at('2026-12-12', '18:00')});
  const now = await updateBlockRule(old, {startMinute: 600}, '2026-12-10');
  expect(now).not.toBe(old);
  expect(await starts(['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'])).toEqual([
    '2026-12-09 09:00',
    '2026-12-10 10:00',
    '2026-12-11 10:00',
    // What was already said about a day to come still holds.
    '2026-12-12 11:00',
  ]);
});

it('taken off the schedule, it stays on the days behind and is gone from the days ahead', async () => {
  const id = await createBlockRule('u1', WORK, '2026-12-01');
  await correctBlock(id, '2026-12-12', {startAt: at('2026-12-12', '11:00'), endAt: at('2026-12-12', '18:00')});
  await endBlockRule(id, '2026-12-10');
  expect(await starts(['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'])).toEqual(['2026-12-09 09:00']);
  // One that never came into use leaves nothing behind.
  const unused = await createBlockRule('u1', {...WORK, title: 'Gym'}, '2026-12-10');
  await endBlockRule(unused, '2026-12-10');
  expect((await getBlockRules('u1')).map(rule => rule.title)).toEqual(['Work']);
});

it('a day is corrected once: said again it is replaced, taken back it is the schedule’s again', async () => {
  const id = await createBlockRule('u1', WORK, '2026-12-01');
  const times = {startAt: at('2026-12-02', '10:00'), endAt: at('2026-12-02', '18:00')};
  const said = await correctBlock(id, '2026-12-02', times);
  expect(await correctBlock(id, '2026-12-02', {...times, skipped: true})).toBe(said);
  expect(await starts(['2026-12-02'])).toEqual([]);
  await deleteBlock(said);
  expect(await starts(['2026-12-02'])).toEqual(['2026-12-02 09:00']);
});

it('refuses what makes no sense, and stores nothing', async () => {
  await createCategory('Food', 'someone else', null, null, 'expense');
  await expect(createBlockRule('u1', {...WORK, title: ' '}, '2026-12-01')).rejects.toMatchObject({rule: 'noTitle'});
  await expect(createBlockRule('u1', {...WORK, days: 0}, '2026-12-01')).rejects.toMatchObject({rule: 'noDays'});
  await expect(createBlockRule('u1', {...WORK, endMinute: 1440}, '2026-12-01')).rejects.toMatchObject({
    rule: 'notATime',
  });
  await expect(createBlockRule('u1', {...WORK, categoryId: 'nobody'}, '2026-12-01')).rejects.toMatchObject({
    rule: 'notAnExpenseCategory',
  });
  expect(await getBlockRules('u1')).toEqual([]);
  const day = {title: 'Dentist', categoryId: null, color: '#775533', day: '2026-12-02'} as const;
  const [ten, eleven] = [at('2026-12-02', '10:00'), at('2026-12-02', '11:00')];
  await expect(createBlock('u1', {...day, startAt: eleven, endAt: ten})).rejects.toMatchObject({
    rule: 'endBeforeStart',
  });
  const id = await createBlock('u1', {...day, startAt: ten, endAt: eleven});
  // An end moved before the stored start is refused too.
  await expect(updateBlock(id, {endAt: ten})).rejects.toMatchObject({rule: 'endBeforeStart'});
  expect(await getBlocks('u1', '2026-12-02', '2026-12-02')).toMatchObject([{title: 'Dentist', endAt: eleven}]);
});
