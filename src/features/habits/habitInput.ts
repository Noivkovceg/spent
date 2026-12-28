import {normalizeAmountInput} from '../../domain/amountInput';

export const TITLE_MAX = 60;
export const NOTE_MAX = 1000;

/** A typed figure ("8", "2,5"), or null while it is not one. */
export const readFigure = (text: string): number | null => {
  const plain = normalizeAmountInput(text);
  const figure = Number(plain);
  return plain === '' || !Number.isFinite(figure) ? null : figure;
};

/** A figure as a field opens with it: no grouping, at most two decimals. */
export const writeFigure = (figure: number): string => String(Math.round(figure * 100) / 100);
