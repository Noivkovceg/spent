/** What the time blocks came to over a period: their time, the named part of it, and the money in them. */
import {blockReport, type Payment} from '../../../src/domain/blockReport';
import type {BlockData, BlockRuleData} from '../../../src/domain/blocks';
import {HOUR_MS, type TimeEntryData} from '../../../src/domain/time';
import type {IsoDay} from '../../../src/domain/types';

const MON = '2026-10-05' as const;
const TUE = '2026-10-06' as const;
const WED = '2026-10-07' as const;
const at = (day: IsoDay, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const TWO_DAYS = {start: MON, next: WED};
const LATER = at('2026-10-20', '12:00');

const rule = (title: string, from: number, to: number, over: Partial<BlockRuleData> = {}): BlockRuleData => ({
  id: title,
  userId: 'u1',
  title,
  categoryId: null,
  color: '#335577',
  days: 127,
  startMinute: from * 60,
  endMinute: to * 60,
  fromDay: '2026-01-01',
  untilDay: null,
  ...over,
});
const did = (title: string, day: IsoDay, from: string, to: string | null): TimeEntryData => ({
  id: `${title} ${day} ${from}`,
  userId: 'u1',
  taskId: null,
  title,
  categoryId: null,
  startAt: at(day, from),
  endAt: to === null ? null : at(day, to),
});
const paid = (title: string, date: string, amount: number): Payment => ({id: `${title} ${date}`, title, date, amount});
const report = (
  rows: {rules: BlockRuleData[]; blocks?: BlockData[]; entries?: TimeEntryData[]; expenses?: Payment[]},
  now = LATER,
) => blockReport({blocks: [], entries: [], expenses: [], ...rows}, TWO_DAYS, now);

it('a block’s own time, and of it the time with a name; nothing is counted twice', () => {
  const [work] = report({
    rules: [rule('Work', 9, 18)],
    entries: [
      did('Report', MON, '10:00', '12:00'),
      did('Call', MON, '11:00', '11:30'), // at the same time as the report
      did('Reading', MON, '17:00', '19:00'), // half of it after work
      did('', TUE, '09:00', '12:00'), // a timer nobody named
    ],
  });
  expect(work).toMatchObject({title: 'Work', ms: 18 * HOUR_MS, namedMs: 3 * HOUR_MS});
  expect(work?.days.map(({day, ms}) => [day, ms / HOUR_MS])).toEqual([
    [MON, 9],
    [TUE, 9],
  ]);
});

it('a block cut by another counts only its own pieces, the longest kind first', () => {
  const totals = report({rules: [rule('Lunch', 13, 14), rule('Work', 9, 18)]});
  expect(totals.map(total => [total.title, total.ms / HOUR_MS, total.days.length])).toEqual([
    ['Work', 16, 2],
    ['Lunch', 2, 2],
  ]);
});

it('a night belongs whole to the day it begins on', () => {
  const [sleep] = report({rules: [rule('Sleep', 23, 7)]});
  expect(sleep?.days.map(({day, ms}) => [day, ms / HOUR_MS])).toEqual([
    [MON, 8],
    [TUE, 8],
  ]);
});

it('what is still to come is not counted', () => {
  const [work] = report({rules: [rule('Work', 9, 18)]}, at(TUE, '10:00'));
  expect(work?.ms).toBe(10 * HOUR_MS);
  expect(report({rules: [rule('Work', 9, 18)]}, at(MON, '08:00'))).toEqual([]);
});

it('the money spent in it, by the time it was spent, with what it most often went on', () => {
  const [commute] = report({
    rules: [rule('Commute', 8, 9)],
    expenses: [
      paid('Taxi', `${MON}T08:10:00`, 20),
      paid('Coffee', `${MON}T08:30:00`, 90),
      paid('taxi ', `${TUE}T08:20:00`, 30),
      paid('Lunch', `${TUE}T09:00:00`, 12), // the block is over at nine
      paid('Bread', TUE, 5), // no time of day said
    ],
  });
  expect(commute).toMatchObject({spent: 140, payments: 3});
  expect(commute?.titles).toEqual([
    {title: 'taxi ', count: 2, spent: 50},
    {title: 'Coffee', count: 1, spent: 90},
  ]);
  expect(commute?.days.map(({spent}) => spent)).toEqual([110, 30]);
});

it('blocks with one name are one kind, under the look they had last', () => {
  const totals = report({
    rules: [
      rule('Work', 9, 12, {id: 'old', untilDay: MON}),
      rule('work', 10, 12, {id: 'new', fromDay: TUE, color: '#775533'}),
    ],
  });
  expect(totals).toHaveLength(1);
  expect(totals[0]).toMatchObject({title: 'work', color: '#775533', ms: 5 * HOUR_MS});
});

it('a skipped day is no day of the block', () => {
  const skipped: BlockData = {
    id: 'b1',
    userId: 'u1',
    ruleId: 'Work',
    title: 'Work',
    categoryId: null,
    color: '#335577',
    day: MON,
    startAt: at(MON, '09:00'),
    endAt: at(MON, '18:00'),
    skipped: true,
  };
  expect(report({rules: [rule('Work', 9, 18)], blocks: [skipped]})[0]?.days.map(({day}) => day)).toEqual([TUE]);
});
