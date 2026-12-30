/** The square shows the part of all colours that is of use for what is picked (Spent 3.3). */
import {colorAt, placeOf, RANGES} from '../../../../src/features/settings/colorRange';

it('finds the place of a colour and the colour of a place', () => {
  const range = RANGES.dark.page;
  expect(colorAt(120, {x: 0.5, y: 0}, range)).toEqual({h: 120, s: 0.5, v: 0.4});
  expect(colorAt(120, {x: 0, y: 1}, range).v).toBeCloseTo(0);
  const place = placeOf(colorAt(30, {x: 0.25, y: 0.75}, RANGES.light.card), RANGES.light.card);
  expect(place.x).toBeCloseTo(0.25);
  expect(place.y).toBeCloseTo(0.75);
});

it('keeps the mark on the square for a colour from outside it', () => {
  expect(placeOf({h: 0, s: 1, v: 1}, RANGES.light.page)).toEqual({x: 1, y: 0});
  expect(placeOf({h: 0, s: 0, v: 0}, RANGES.light.page)).toEqual({x: 0, y: 1});
});
