import type {Period} from '../domain/period';

/** "In short" on a page of Stats: the review feature's part, handed to the pages because no feature imports another. */
export interface InShortPart {
  area: 'money' | 'time' | 'phone';
  period: Period;
  /** The month on the page; left out where the page shows a week. */
  yearMonth?: string;
}
