import type {Bound} from './habits';

/** Goals and monthly reviews (schema v8): what the user decides to change, and whether it did. */

/** A budget for time: so many minutes a week, for a category or for one title. */
export interface TimeGoalData {
  id: string;
  userId: string;
  /** '' when it is about a category. */
  title: string;
  categoryId: string | null;
  kind: Bound;
  minutes: number;
}

/** What a month's goal is measured in; 'words' is measured by nobody and ticked off by hand. */
export const GOAL_KINDS = ['money', 'count', 'time', 'screen', 'habit', 'words'] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];

/** A change to make in a month: "Taxi, at most 8 times". */
export interface MonthGoalData {
  id: string;
  userId: string;
  /** 'YYYY-MM' */
  month: string;
  kind: GoalKind;
  direction: Bound;
  title: string;
  categoryId: string | null;
  habitId: string | null;
  /** Money, times, minutes, percent, or for the phone's screen minutes a day, by its kind. */
  target: number;
  /** The same figure for the month it was set from. */
  baseline: number;
  doneAt: number | null;
  sortOrder: number;
}

/** The user's own words about a month. */
export interface MonthReviewData {
  id: string;
  userId: string;
  month: string;
  wentWell: string;
  toChange: string;
  finishedAt: number | null;
}
