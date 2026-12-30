import {hourUnder, scrollFor, zoomed} from '../../../src/domain/hourZoom';

const range = {least: 45, most: 400};

it('grows with the fingers, within what can be read and what fits', () => {
  expect(zoomed(100, 2, range)).toBe(200);
  expect(zoomed(200, 5, range)).toBe(400);
  expect(zoomed(100, 0.1, range)).toBe(45);
});

it('settles on the usual height when it comes near it', () => {
  expect(zoomed(200, 0.52, range)).toBe(100);
  expect(zoomed(200, 0.53, range)).toBe(106);
});

it('keeps the hour under the fingers where it is', () => {
  const at = hourUnder(800, 300, 10, 80);
  const scrolled = scrollFor(at, 300, 10, 240);
  expect(hourUnder(scrolled, 300, 10, 240)).toBeCloseTo(at);
});

it('never scrolls above the first hour', () => {
  expect(scrollFor(hourUnder(0, 300, 10, 80), 300, 10, 40)).toBe(0);
});
