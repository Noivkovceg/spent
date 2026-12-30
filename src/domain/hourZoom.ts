/** Pinching the calendar: how tall an hour becomes, and where the page then has to stand. Pure. */

export interface ZoomRange {
  /** In percent of an hour's usual height. */
  least: number;
  most: number;
}

/** This near to the usual height it is the usual height: there is a way back without measuring. */
const SNAP = 5;

/** The zoom after fingers that began at `from` percent moved `spread` times as far apart. */
export const zoomed = (from: number, spread: number, {least, most}: ZoomRange): number => {
  const next = Math.min(most, Math.max(least, Math.round(from * spread)));
  return Math.abs(next - 100) <= SNAP ? 100 : next;
};

/** Which hour of the line lies under the fingers, `focal` down the page; `above` is what stands over the line. */
export const hourUnder = (scrolled: number, focal: number, above: number, hour: number): number =>
  (scrolled + focal - above) / hour;

/** How far the page is scrolled for that same hour to lie under them still. */
export const scrollFor = (at: number, focal: number, above: number, hour: number): number =>
  Math.max(0, at * hour + above - focal);
