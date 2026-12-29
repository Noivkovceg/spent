import type {DiaryPhoto} from '../../domain/diary';

/** Width to height, within what still looks like a photo and not a stripe. */
const NARROWEST = 0.6;
const WIDEST = 1.9;

const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/** How wide a photo is drawn for its height. */
export const shapeOf = ({width, height}: DiaryPhoto): number => within(width / height, NARROWEST, WIDEST);

/** How many photos a card shows; the last of them says how many more there are. */
export const SHOWN_ON_CARD = 3;

/** The shape of a card's row of photos: a tall one alone is cut, so that the words are seen as well. */
export const shapeOnCard = (photos: readonly DiaryPhoto[]): number =>
  within(
    photos.slice(0, SHOWN_ON_CARD).reduce((sum, photo) => sum + shapeOf(photo), 0),
    0.9,
    3,
  );
