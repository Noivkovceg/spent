/** A day drawn very small: each half hour one colour, and never more stripes than there is to see. */
import fc from 'fast-check';
import {stripesOf} from '../../../src/domain/dayStripes';
import {MINUTE_MS, daySpan} from '../../../src/domain/time';

const DAY = daySpan('2026-10-05');
const thing = (from: string, to: string, color: string) => ({
  start: new Date(`2026-10-05T${from}:00`).getTime(),
  end: new Date(`2026-10-05T${to}:00`).getTime(),
  color,
});
const read = (...things: Array<ReturnType<typeof thing>>) =>
  stripesOf(things, DAY).map(({from, to, color}) => `${from * 24}-${to * 24} ${color}`);

it('gives a half hour the colour that fills most of it, and joins neighbours alike', () => {
  expect(read(thing('09:00', '10:30', 'blue'), thing('10:30', '12:00', 'blue'))).toEqual(['9-12 blue']);
  expect(read(thing('09:00', '09:10', 'red'), thing('09:10', '10:00', 'blue'))).toEqual(['9-10 blue']);
  expect(read(thing('09:00', '10:00', 'blue'), thing('10:00', '11:00', 'red'))).toEqual(['9-10 blue', '10-11 red']);
});

it('adds up small things of one colour, and leaves out what is too little to see', () => {
  expect(read(thing('09:00', '09:10', 'red'), thing('09:20', '09:30', 'red'), thing('09:10', '09:20', 'blue'))).toEqual(
    ['9-9.5 red'],
  );
  expect(read(thing('09:00', '09:04', 'red'))).toEqual([]);
  expect(read()).toEqual([]);
});

it('stays in order, inside the day and apart, whatever the day held', () => {
  const some = fc.record({
    start: fc.integer({min: -300, max: 1600}),
    length: fc.integer({min: 0, max: 900}),
    color: fc.constantFrom('red', 'blue', 'green'),
  });
  fc.assert(
    fc.property(fc.array(some, {maxLength: 60}), things => {
      const stripes = stripesOf(
        things.map(({start, length, color}) => ({
          start: DAY.start + start * MINUTE_MS,
          end: DAY.start + (start + length) * MINUTE_MS,
          color,
        })),
        DAY,
      );
      let end = 0;
      let color = '';
      for (const stripe of stripes) {
        expect(stripe.from).toBeGreaterThanOrEqual(end);
        expect(stripe.to).toBeGreaterThan(stripe.from);
        // Two of one colour that touch would have been one.
        expect(stripe.from === end && stripe.color === color).toBe(false);
        ({to: end, color} = stripe);
      }
      expect(end).toBeLessThanOrEqual(1);
    }),
  );
});
