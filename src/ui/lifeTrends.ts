import type {Period} from '../domain/period';

/** The rest of life under the money of Trends: the review feature's part, handed over because no feature imports another. */
export interface LifeTrendsPart {
  /** What is beside each other; years have no page of their own to open. */
  span?: 'months' | 'years';
  /** The months (or years) shown, oldest first, as the page names them. */
  months: ReadonlyArray<{key: string; period: Period; label: string; name: string}>;
}
