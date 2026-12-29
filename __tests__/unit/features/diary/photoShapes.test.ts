/** The shapes the diary's photos are drawn in (Spent). */
import {shapeOf, shapeOnCard} from '../../../../src/features/diary/photoShapes';

const photo = (width: number, height: number) => ({name: 'x', width, height});

it('keeps a photo’s own shape, but for one that would be a stripe', () => {
  expect(shapeOf(photo(1600, 1200))).toBeCloseTo(4 / 3);
  expect(shapeOf(photo(400, 4000))).toBe(0.6);
  expect(shapeOf(photo(4000, 400))).toBe(1.9);
});

it('a card’s row is as wide as its first three photos beside one another, within what leaves room for words', () => {
  expect(shapeOnCard([photo(900, 1600)])).toBe(0.9);
  expect(shapeOnCard([photo(1000, 1000), photo(1000, 1000)])).toBe(2);
  expect(shapeOnCard([photo(1600, 900), photo(1600, 900)])).toBe(3);
  // The fourth is only counted.
  const three = [photo(700, 1000), photo(700, 1000), photo(700, 1000)];
  expect(shapeOnCard([...three, photo(1000, 1000)])).toBeCloseTo(shapeOnCard(three));
});
