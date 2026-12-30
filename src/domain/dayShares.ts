import {overlapMs, type Span} from './time';

/** One category's part of a day. */
export interface DayShare {
  /** The category's id; '' for none. */
  key: string;
  ms: number;
}

/** A day's time by category for the month's small bar, the longest first. */
export const dayShares = (things: ReadonlyArray<Span & {categoryId: string | null}>, window: Span): DayShare[] => {
  const totals = new Map<string, number>();
  for (const thing of things) {
    const key = thing.categoryId ?? '';
    totals.set(key, (totals.get(key) ?? 0) + overlapMs(thing, window));
  }
  return [...totals]
    .filter(([, ms]) => ms > 0)
    .map(([key, ms]) => ({key, ms}))
    .sort((a, b) => b.ms - a.ms || (a.key < b.key ? -1 : 1));
};
