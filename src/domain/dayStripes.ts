import {overlapMs, type Span} from './time';

/** A stretch of one colour in a day drawn very small; both ends are shares of the day. */
export interface Stripe {
  from: number;
  to: number;
  color: string;
}

/** A day is cut into so many slices: half an hour each, about the least that can be seen at this size. */
const SLICES = 48;
/** Less than this share of a slice is too little to colour it. */
const LEAST = 1 / 6;

/**
 * A day as stripes for the month's small picture: each half hour takes the colour that fills most of
 * it, and neighbours alike become one. However many things a day held, there is little to draw.
 */
export const stripesOf = (things: ReadonlyArray<Span & {color: string}>, window: Span): Stripe[] => {
  const slice = (window.end - window.start) / SLICES;
  const stripes: Stripe[] = [];
  for (let i = 0; i < SLICES; i++) {
    const own = {start: window.start + i * slice, end: window.start + (i + 1) * slice};
    const byColor = new Map<string, number>();
    for (const thing of things) {
      const ms = overlapMs(thing, own);
      if (ms > 0) {
        byColor.set(thing.color, (byColor.get(thing.color) ?? 0) + ms);
      }
    }
    const [most] = [...byColor].sort((a, b) => b[1] - a[1]);
    if (!most || most[1] < slice * LEAST) {
      continue;
    }
    const [color] = most;
    const last = stripes[stripes.length - 1];
    if (last && last.color === color && last.to === i / SLICES) {
      last.to = (i + 1) / SLICES;
    } else {
      stripes.push({from: i / SLICES, to: (i + 1) / SLICES, color});
    }
  }
  return stripes;
};
