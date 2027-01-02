/** Hidden amounts: the figure goes, and nothing tells how long it was; the currency stays. */
import {hideFigure, isFigureHidden} from '../../../src/platform/hiddenAmounts';

it.each([
  ['TMT\u00a01,240.50', 'TMT\u00a0••••'],
  ['1\u202f234,5\u00a0TMT', '••••\u00a0TMT'],
  ['₹7', '₹••••'],
  ['١٬٢٣٤ TMT', '•••• TMT'],
  ['', ''],
])('%s is written %s', (amount, hidden) => {
  expect(hideFigure(amount)).toBe(hidden);
});

it('knows its own writing', () => {
  expect(isFigureHidden(hideFigure('TMT 5'))).toBe(true);
  expect(isFigureHidden('TMT 5')).toBe(false);
});
