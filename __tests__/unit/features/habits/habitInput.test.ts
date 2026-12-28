/** Figures as people type them. */
import {readFigure, writeFigure} from '../../../../src/features/habits/habitInput';

it('reads a comma or a dot, any digits, and nothing else as a figure', () => {
  expect(['8', '2,5', '2.5', '٣', '0'].map(readFigure)).toEqual([8, 2.5, 2.5, 3, 0]);
  expect(['', ' ', '.', 'abc'].map(readFigure)).toEqual([null, null, null, null]);
});

it('writes one without grouping, to two decimals', () => {
  expect([12500, 4.25, 1 / 3].map(writeFigure)).toEqual(['12500', '4.25', '0.33']);
});
