/**
 * Where things stand on a day's time line (Spent, stage 2). The rules worth a test: whatever overlaps,
 * every card keeps a place of its own to read and to tap; midnight cuts a card's drawing, not its time. (Clock changes: integration/calendarZones.test.ts.)
 */
import fc from 'fast-check';
import {
  cardNear,
  foldMoney,
  heightOf,
  hourMarks,
  layOutBands,
  layOutCards,
  minuteOf,
  momentAt,
  momentOfDate,
  openingMoment,
  topOf,
  type LaidCard,
  type TimeScale,
} from '../../../src/domain/dayLayout';
import {placeBlocks, type BlockRuleData} from '../../../src/domain/blocks';
import {daySpan, MINUTE_MS} from '../../../src/domain/time';
import type {IsoDay} from '../../../src/domain/types';

const DAY = '2026-10-05' as const;
const at = (clock: string, day: IsoDay = DAY): number => new Date(`${day}T${clock}:00`).getTime();
const thing = (id: string, from: string, to: string) => ({id, start: at(from), end: at(to)});
/** 80 points an hour; a line of words is 20 high, a quarter of an hour. */
const LEAST = 20;
const scale: TimeScale = {window: daySpan(DAY), hour: 80};
type Named = {id: string; start: number; end: number};
const lay = (...items: Named[]) => layOutCards(items, scale, LEAST);
const find = (cards: LaidCard<Named>[], id: string): LaidCard<Named> => {
  const card = cards.find(one => one.about.id === id);
  if (!card) {
    throw new Error(`no card ${id}`);
  }
  return card;
};

describe('the scale', () => {
  it('puts a moment where its time is, and an ordinary day is 24 hours tall', () => {
    expect(topOf(at('09:30'), scale)).toBe(9.5 * 80);
    expect(heightOf(scale)).toBe(24 * 80);
    expect(hourMarks(scale.window).map(minuteOf)).toEqual(Array.from({length: 24}, (_, i) => i * 60));
  });

  it('reads a tap as the quarter of an hour it fell in, never past the day', () => {
    expect(momentAt(9.4 * 80, scale)).toBe(at('09:15'));
    expect(momentAt(-5, scale)).toBe(at('00:00'));
    expect(momentAt(24 * 80 + 9, scale)).toBe(at('23:45'));
  });
});

describe('cards', () => {
  it('one on its own is as wide as the line, at its time and its length', () => {
    expect(lay(thing('a', '09:00', '10:30'))).toEqual([
      expect.objectContaining({
        top: 720,
        height: 120,
        left: 0,
        level: 0,
        fromBefore: false,
        goesOn: false,
        words: {top: 0, height: 120, right: 1},
      }),
    ]);
  });

  it('two that only meet do not touch each other', () => {
    expect(lay(thing('a', '09:00', '10:00'), thing('b', '10:00', '11:00')).map(card => card.level)).toEqual([0, 0]);
  });

  it('a short one lies on the longer one, further right, and the longer one keeps its first lines', () => {
    const cards = lay(thing('call', '10:00', '10:30'), thing('report', '09:00', '12:00'));
    expect(cards.map(card => card.about.id)).toEqual(['report', 'call']); // the order to draw them in
    expect(find(cards, 'call')).toMatchObject({level: 1, left: 0.3});
    expect(find(cards, 'report').words).toEqual({top: 0, height: 80, right: 1});
  });

  it('one covered from its start has its words further down', () => {
    const cards = lay(thing('report', '09:00', '12:00'), thing('call', '09:00', '09:30'));
    expect(find(cards, 'report').words).toEqual({top: 40, height: 200, right: 1});
  });

  it('one covered from end to end shares the line in halves', () => {
    const cards = lay(thing('music', '09:00', '10:00'), thing('cleaning', '09:00', '10:00'));
    expect(find(cards, 'cleaning')).toMatchObject({level: 1, left: 0.48});
    expect(find(cards, 'music').words).toEqual({top: 0, height: 80, right: 0.48});
  });

  it('timers begun together share the line evenly, however many they are', () => {
    const together = (count: number) =>
      lay(...Array.from({length: count}, (_, i) => thing(`t${i}`, '09:00', '10:00'))).map(({left, words}) => [
        Number(left.toFixed(2)),
        Number(words.right.toFixed(2)),
      ]);
    expect(together(3)).toEqual([
      [0, 0.32],
      [0.32, 0.64],
      [0.64, 1],
    ]);
    expect(together(4).map(([left]) => left)).toEqual([0, 0.24, 0.48, 0.72]);
  });

  it('those begun together on something longer share what it leaves them', () => {
    const cards = lay(
      thing('trip', '08:00', '14:00'),
      thing('music', '09:00', '10:00'),
      thing('book', '09:00', '10:00'),
    );
    expect(cards.map(({left}) => Number(left.toFixed(3)))).toEqual([0, 0.3, 0.636]);
  });

  it('three deep, each lies on the one below and all can still be read', () => {
    const cards = lay(
      thing('trip', '08:00', '14:00'),
      thing('book', '09:00', '12:00'),
      thing('call', '10:00', '11:00'),
    );
    expect(cards.map(card => [card.about.id, card.level])).toEqual([
      ['trip', 0],
      ['book', 1],
      ['call', 2],
    ]);
    const lefts = cards.map(card => card.left);
    expect(lefts[1]).toBeCloseTo(0.3);
    expect(lefts[2]).toBeCloseTo(0.51);
    expect(cards.every(card => card.words.height >= LEAST)).toBe(true);
  });

  it('two short ones on a long one share a level when they are apart', () => {
    const cards = lay(thing('work', '09:00', '13:00'), thing('a', '09:30', '10:00'), thing('b', '11:00', '11:30'));
    expect(cards.map(card => card.level)).toEqual([0, 1, 1]);
  });

  it('very short ones are a line tall, and stand beside each other where that makes them meet', () => {
    const cards = lay(thing('a', '09:00', '09:02'), thing('b', '09:05', '09:07'), thing('c', '09:30', '09:31'));
    expect(cards.every(card => card.height === LEAST)).toBe(true);
    expect(find(cards, 'a')).toMatchObject({level: 0, words: {right: 0.48}});
    expect(find(cards, 'b')).toMatchObject({level: 1, left: 0.48});
    expect(find(cards, 'c').level).toBe(0);
  });

  it('a timer started this moment is there already, and one in the day’s last minutes stays inside it', () => {
    expect(lay(thing('new', '09:00', '09:00'))).toEqual([expect.objectContaining({top: 720, height: LEAST})]);
    expect(lay(thing('late', '23:57', '23:59'))).toEqual([
      expect.objectContaining({top: 24 * 80 - LEAST, height: LEAST}),
    ]);
  });

  it('midnight cuts what is drawn and says on which side it goes on', () => {
    const night = {id: 'n', start: at('22:00', '2026-10-04'), end: at('02:00')};
    const late = {id: 'l', start: at('23:00'), end: at('01:00', '2026-10-06')};
    expect(find(lay(night, late), 'n')).toMatchObject({top: 0, height: 160, fromBefore: true, goesOn: false});
    expect(find(lay(night, late), 'l')).toMatchObject({top: 23 * 80, height: 80, fromBefore: false, goesOn: true});
    // Ended exactly at midnight: it belongs to the day before alone.
    expect(lay({id: 'x', start: at('22:00', '2026-10-04'), end: at('00:00')})).toEqual([]);
    expect(lay({id: 'y', start: at('00:00', '2026-10-06'), end: at('01:00', '2026-10-06')})).toEqual([]);
  });

  const items = fc.array(fc.record({from: fc.integer({min: 0, max: 1430}), minutes: fc.integer({min: 0, max: 600})}), {
    maxLength: 60,
  });

  it('whatever the day holds: all are there, inside the line, tall enough, and no two on one level meet', () => {
    fc.assert(
      fc.property(items, given => {
        const cards = layOutCards(
          given.map(({from, minutes}, i) => ({
            id: `${i}`,
            start: scale.window.start + from * MINUTE_MS,
            end: scale.window.start + (from + minutes) * MINUTE_MS,
          })),
          scale,
          LEAST,
        );
        expect(cards).toHaveLength(given.length);
        for (const card of cards) {
          expect(card.height).toBeGreaterThanOrEqual(LEAST);
          expect(card.top).toBeGreaterThanOrEqual(0);
          expect(card.top + card.height).toBeLessThanOrEqual(heightOf(scale) + 0.001);
          expect(card.left).toBeLessThanOrEqual(0.8);
          expect(card.words.height).toBeGreaterThanOrEqual(LEAST - 0.001);
          expect(card.words.right).toBeGreaterThan(card.left);
          for (const other of cards) {
            if (other !== card && other.level === card.level) {
              const meet = Math.min(card.top + card.height, other.top + other.height) - Math.max(card.top, other.top);
              expect(meet).toBeLessThanOrEqual(1);
            }
          }
        }
      }),
      {numRuns: 60},
    );
  });
});

describe('a tap beside a thin card', () => {
  const cards = lay(thing('short', '09:00', '09:05'), thing('long', '12:00', '14:00'));
  const yOf = (clock: string): number => topOf(at(clock), scale);

  it('means the card, as far as a finger reaches', () => {
    expect(cardNear(cards, {y: yOf('09:00') - 10, x: 0.5})?.about.id).toBe('short');
    expect(cardNear(cards, {y: yOf('09:00') + LEAST + 13, x: 0.5})?.about.id).toBe('short');
    expect(cardNear(cards, {y: yOf('09:00') + LEAST + 20, x: 0.5})).toBeNull();
  });

  it('means the empty place beside a tall one', () => {
    expect(cardNear(cards, {y: yOf('14:00') + 4, x: 0.5})).toBeNull();
    expect(cardNear(cards, {y: yOf('10:30'), x: 0.5})).toBeNull();
  });

  it('means the nearer of two, and not one that starts further right', () => {
    const two = lay(thing('a', '09:00', '09:05'), thing('b', '09:25', '09:30'));
    expect(cardNear(two, {y: yOf('09:16'), x: 0.5})?.about.id).toBe('a');
    expect(cardNear(two, {y: yOf('09:24'), x: 0.5})?.about.id).toBe('b');
    const inset = lay(thing('a', '09:00', '09:05'), thing('b', '09:01', '09:04'));
    expect(cardNear(inset, {y: yOf('09:16'), x: 0.1})?.about.id).toBe('a');
  });
});

describe('time blocks as bands', () => {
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

  it('cut each other and the ends of the day, and never overlap', () => {
    const placed = placeBlocks(
      [rule('Sleep', 23 * 60, 7 * 60), rule('Work', 540, 1080), rule('Lunch', 780, 840)],
      [],
      [DAY],
    );
    const bands = layOutBands(placed, scale);
    expect(bands.map(band => [band.about.title, band.top / 80, band.height / 80])).toEqual([
      ['Sleep', 0, 7],
      ['Work', 9, 4],
      ['Lunch', 13, 1],
      ['Work', 14, 4],
      ['Sleep', 23, 1],
    ]);
    expect(bands[0]).toMatchObject({fromBefore: true, goesOn: false});
    expect(bands[4]).toMatchObject({fromBefore: false, goesOn: true});
    // Each piece knows how long its whole block is: the night past midnight, work without the lunch in it.
    expect(bands.map(band => band.length / (60 * MINUTE_MS))).toEqual([8, 8, 1, 8, 8]);
  });
});

describe('money', () => {
  const spent = (id: string, clock: string, amount: number) => ({id, at: at(clock), amount});

  it('stands at its time; what was spent close together is one mark with the sum', () => {
    const marks = foldMoney([spent('c', '18:00', 40), spent('a', '09:00', 0.1), spent('b', '09:06', 0.2)], scale, 24);
    expect(marks.map(mark => [mark.key, mark.top, mark.amount])).toEqual([
      ['a b', 720, 0.3],
      ['c', 1440, 40],
    ]);
  });

  it('keeps marks apart, whole at both ends of the day, and leaves other days out', () => {
    const marks = foldMoney(
      [spent('first', '00:00', 1), spent('last', '23:59', 2), {id: 'other', at: at('00:00', '2026-10-06'), amount: 9}],
      scale,
      24,
    );
    expect(marks.map(mark => mark.top)).toEqual([12, 24 * 80 - 12]);
    const busy = Array.from({length: 60}, (_, i) => ({id: `${i}`, at: at('08:00') + i * 7 * MINUTE_MS, amount: 1}));
    const tops = foldMoney(busy, scale, 24).map(mark => mark.top);
    expect(tops.every((top, i) => i === 0 || top - (tops[i - 1] ?? 0) >= 24)).toBe(true);
  });
});

describe('the moment a day opens at', () => {
  const first = {start: at('10:00'), end: at('11:00')};
  const work = {start: at('09:00'), end: at('18:00')};
  const sleep = {start: at('23:00', '2026-10-04'), end: at('07:00')};
  const later = at('12:00', '2026-10-09');

  it('is a little before now today, and before the first thing on another day', () => {
    expect(openingMoment(DAY, at('15:00'), [first], [work])).toBe(at('13:30'));
    expect(openingMoment(DAY, later, [first], [])).toBe(at('09:00'));
    expect(openingMoment(DAY, later, [first], [sleep, work])).toBe(at('08:00'));
  });

  it('is the morning on an empty day, and never before midnight', () => {
    expect(openingMoment(DAY, later, [], [sleep])).toBe(at('07:00'));
    expect(openingMoment(DAY, at('00:20'), [], [])).toBe(at('00:00'));
  });
});

it('reads a stored date as a moment only when it says a time', () => {
  expect(momentOfDate('2026-10-05T09:30:00')).toBe(at('09:30'));
  expect(momentOfDate('2026-10-05')).toBeNull();
  expect(momentOfDate('nonsense')).toBeNull();
});
