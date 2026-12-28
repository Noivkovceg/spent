/** Time blocks: which one holds when. */
import {blockAt, momentOfMinute, placeBlocks, type BlockData, type BlockRuleData} from '../../../src/domain/blocks';
import {bitOf, EVERY_DAY, fallsOn, toggleWeekday, weekFrom, weekdayOf, WORK_DAYS} from '../../../src/domain/weekdays';
import type {IsoDay} from '../../../src/domain/types';

const MON = '2026-12-28' as const;
const TUE = '2026-12-29' as const;
const at = (day: IsoDay, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

const rule = (title: string, from: number, to: number, over: Partial<BlockRuleData> = {}): BlockRuleData => ({
  id: title,
  userId: 'u1',
  title,
  categoryId: null,
  color: '#335577',
  days: EVERY_DAY,
  startMinute: from * 60,
  endMinute: to * 60,
  fromDay: '2026-01-01',
  untilDay: null,
  ...over,
});
const block = (title: string, day: IsoDay, from: string, to: string, over: Partial<BlockData> = {}): BlockData => ({
  id: `${title} ${day}`,
  userId: 'u1',
  ruleId: null,
  title,
  categoryId: null,
  color: '#775533',
  day,
  startAt: at(day, from),
  endAt: at(day, to),
  skipped: false,
  ...over,
});
/** "Work 09:00-18:00" for each piece, in order. */
const read = (rules: BlockRuleData[], blocks: BlockData[] = [], days: IsoDay[] = [MON]): string[] => {
  const clock = (moment: number): string => new Date(moment).toTimeString().slice(0, 5);
  return placeBlocks(rules, blocks, days).map(one => `${one.title} ${clock(one.start)}-${clock(one.end)}`);
};

it('knows the weekday of a day, and weekdays as bits', () => {
  expect([weekdayOf(MON), weekdayOf('2026-12-27'), weekdayOf('2024-02-29')]).toEqual([1, 0, 4]);
  expect(fallsOn(WORK_DAYS, MON)).toBe(true);
  expect(fallsOn(WORK_DAYS, '2026-12-27')).toBe(false);
  expect(toggleWeekday(toggleWeekday(0, 1), 1)).toBe(0);
  expect(weekFrom(1)).toEqual([1, 2, 3, 4, 5, 6, 0]);
});

it('a block stands on its weekdays, from its first day to its last', () => {
  expect(read([rule('Work', 9, 18, {days: bitOf(1)})], [], [MON, TUE])).toEqual(['Work 09:00-18:00']);
  expect(read([rule('Work', 9, 18, {fromDay: TUE})])).toEqual([]);
  expect(read([rule('Work', 9, 18, {untilDay: '2026-12-27'})])).toEqual([]);
});

it('one over midnight holds on both days, and last night’s reaches into the first day shown', () => {
  const [last, tonight] = placeBlocks([rule('Sleep', 23, 7)], [], [MON]);
  expect([last?.day, last?.end]).toEqual(['2026-12-27', at(MON, '07:00')]);
  expect([tonight?.start, tonight?.end]).toEqual([at(MON, '23:00'), at(TUE, '07:00')]);
});

it('only one holds at a time: the one that starts later cuts the longer one in two', () => {
  expect(read([rule('Work', 9, 18), rule('Lunch', 13, 14)])).toEqual([
    'Work 09:00-13:00',
    'Lunch 13:00-14:00',
    'Work 14:00-18:00',
  ]);
  const placed = placeBlocks([rule('Work', 9, 18), rule('Lunch', 13, 14)], [], [MON]);
  expect(new Set(placed.map(one => one.key)).size).toBe(3);
  // Each piece still knows the whole.
  expect(placed[2]).toMatchObject({title: 'Work', wholeStart: at(MON, '09:00'), wholeEnd: at(MON, '18:00')});
});

it('what was said about a day replaces the schedule there, and only there', () => {
  const late = block('Work', MON, '10:30', '19:00', {ruleId: 'Work'});
  expect(read([rule('Work', 9, 18)], [late], [MON, TUE])).toEqual(['Work 10:30-19:00', 'Work 09:00-18:00']);
  expect(read([rule('Work', 9, 18)], [{...late, skipped: true}])).toEqual([]);
  // A day's own block beats the schedule even where the schedule starts later.
  expect(read([rule('Lunch', 13, 14)], [block('Dentist', MON, '12:00', '15:00')])).toEqual(['Dentist 12:00-15:00']);
});

it('lunch planned inside work still cuts it when only the hours of work were corrected', () => {
  const rules = [rule('Work', 9, 18), rule('Lunch', 13, 14)];
  const long = block('Work', MON, '09:20', '19:00', {ruleId: 'Work'});
  expect(read(rules, [long])).toEqual(['Work 09:20-13:00', 'Lunch 13:00-14:00', 'Work 14:00-19:00']);
  // Work over at noon: there was no lunch in it, and it is where it was planned.
  expect(read(rules, [{...long, endAt: at(MON, '12:00')}])).toEqual(['Work 09:20-12:00', 'Lunch 13:00-14:00']);
  // One that only touched work's end is not a break in it.
  const commute = [rule('Work', 9, 18), rule('Commute', 18, 19)];
  expect(read(commute, [long])).toEqual(['Work 09:20-19:00']);
});

it('says which block holds at a moment: its start is in it, its end is not', () => {
  const placed = placeBlocks([rule('Commute', 8, 9), rule('Work', 9, 18)], [], [MON]);
  expect(blockAt(placed, at(MON, '08:59'))?.title).toBe('Commute');
  expect(blockAt(placed, at(MON, '09:00'))?.title).toBe('Work');
  expect(blockAt(placed, at(MON, '18:00'))).toBeNull();
  expect(momentOfMinute(MON, 1440)).toBe(at(TUE, '00:00'));
  expect(placeBlocks([rule('Work', 9, 18)], [], [])).toEqual([]);
});
