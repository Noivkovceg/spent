/** A new block's colour is one no other block has, for as long as there are any. */
import palette from '../../../../assets/jsons/categoryColors.json';
import {BLOCK_COLORS, freshColor} from '../../../../src/features/calendar/blockColors';

it('is out of the app’s palette, and different every time until the palette is used up', () => {
  const all = Object.keys(palette);
  const used: string[] = [];
  for (let i = 0; i < all.length; i++) {
    used.push(freshColor(used));
  }
  expect([...used].sort()).toEqual([...all].sort());
  expect(freshColor(used)).toBe(BLOCK_COLORS.work);
});
