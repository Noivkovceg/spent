import {itemsOf, type DiaryEntry} from '../../domain/diary';
import {shapeOnCard} from '../../ui/photoShapes';

/** How much of an entry its card shows. */
export const CARD_LINES = 9;
/** About how many letters fit on a line of a narrow card. */
const LINE = 22;

/** About how tall an entry's card is, in lines of text. */
const heightOf = ({title, body, isList, photos}: DiaryEntry): number => {
  const lines = isList
    ? itemsOf(body).length
    : body.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / LINE)), 0);
  // A line of text is about an eighth of a narrow card's width.
  const pictures = photos.length === 0 ? 0 : Math.round(8 / shapeOnCard(photos));
  return 2 + pictures + (title === '' ? 0 : 1) + (body === '' ? 0 : Math.min(CARD_LINES, lines));
};

/** The entries side by side in `count` columns: each goes under the shortest, so none is much longer than the rest. */
export const inColumns = (entries: readonly DiaryEntry[], count: number): DiaryEntry[][] => {
  const columns = Array.from({length: count}, (): {entries: DiaryEntry[]; height: number} => ({
    entries: [],
    height: 0,
  }));
  for (const entry of entries) {
    const shortest = columns.reduce((least, column) => (column.height < least.height ? column : least));
    shortest.entries.push(entry);
    shortest.height += heightOf(entry);
  }
  return columns.map(column => column.entries);
};

/** The least a card needs to hold a few words on a line. */
const CARD_WIDTH = 160;
const MOST_COLUMNS = 4;

/** How many cards fit side by side on a screen this wide, with text this large. */
export const columnsThatFit = (width: number, fontScale: number): number =>
  Math.min(MOST_COLUMNS, Math.max(1, Math.floor(width / (CARD_WIDTH * Math.max(1, fontScale)))));
