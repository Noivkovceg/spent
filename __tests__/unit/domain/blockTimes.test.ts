/** Typed clock times as moments of a block, and what the Today page says about now. */
import {blocksNow, endAfter, startNear} from '../../../src/domain/blockTimes';
import {placeBlocks, type BlockRuleData} from '../../../src/domain/blocks';
import type {IsoDay} from '../../../src/domain/types';

const DAY = '2026-10-05' as const;
const at = (day: IsoDay, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const rule = (title: string, startMinute: number, endMinute: number): BlockRuleData => ({
  id: title,
  userId: 'u1',
  title,
  categoryId: null,
  color: '#335577',
  days: 127,
  startMinute,
  endMinute,
  fromDay: '2026-01-01',
  untilDay: null,
});

it('a start is on its day, or in the night beside it when that is what it must mean', () => {
  const planned = at(DAY, '23:00');
  expect(startNear(DAY, 30, planned)).toBe(at('2026-10-06', '00:30'));
  expect(startNear(DAY, 22 * 60, planned)).toBe(at(DAY, '22:00'));
  expect(startNear(DAY, 23 * 60 + 50, at(DAY, '00:10'))).toBe(at('2026-10-04', '23:50'));
  expect(startNear(DAY, 9 * 60, at(DAY, '09:00'))).toBe(at(DAY, '09:00'));
  // A morning's block moved to the evening stays on its day.
  expect(startNear(DAY, 21 * 60 + 30, at(DAY, '09:00'))).toBe(at(DAY, '21:30'));
});

it('an end is the first such time after the start, at most a day later', () => {
  expect(endAfter(at(DAY, '23:00'), 7 * 60)).toBe(at('2026-10-06', '07:00'));
  expect(endAfter(at(DAY, '09:00'), 18 * 60)).toBe(at(DAY, '18:00'));
  expect(endAfter(at(DAY, '09:00'), 9 * 60)).toBe(at('2026-10-06', '09:00'));
});

it('says what holds now and what begins next; going on after a break is not beginning', () => {
  const placed = placeBlocks(
    [rule('Work', 540, 1080), rule('Lunch', 780, 840), rule('Commute', 1080, 1140)],
    [],
    [DAY],
  );
  const said = (clock: string) => {
    const {now, next} = blocksNow(placed, at(DAY, clock));
    return [now?.title ?? null, next?.title ?? null];
  };
  expect(said('08:00')).toEqual([null, 'Work']);
  expect(said('10:00')).toEqual(['Work', 'Lunch']);
  expect(said('13:30')).toEqual(['Lunch', 'Commute']);
  expect(said('18:00')).toEqual(['Commute', null]);
  expect(said('20:00')).toEqual([null, null]);
});
