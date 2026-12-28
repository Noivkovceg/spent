import type {GoalKind, MonthGoalData} from '../../domain/goals';
import type {Standing} from '../../domain/goalProgress';
import type {Bound} from '../../domain/habits';
import {MINUTE_MS} from '../../domain/time';
import {formatPercent} from '../../platform/numberFormat';
import type {Say} from './findingText';

/** A goal in words: what it is, how far it is, and how it stands. */

/** The kinds that have a figure; own words have none. */
type MeasuredKind = Exclude<GoalKind, 'words'>;

/** A figure in the goal's own measure: an amount, "8 times", "40 h", "80%". */
export const figureWords = (kind: MeasuredKind, value: number, {t, amount, length}: Say): string => {
  switch (kind) {
    case 'money':
      return amount(value);
    case 'count':
      return t('review.times', {count: value});
    case 'time':
      return length(value * MINUTE_MS);
    case 'habit':
      return formatPercent(value);
  }
};

/** "Taxi", "Eating out", "Read": what a goal is about. `habit` is its name, when the goal is about one. */
export const subjectWords = (
  goal: Pick<MonthGoalData, 'kind' | 'title' | 'categoryId'>,
  habit: string,
  say: Say,
): string => (goal.kind === 'habit' ? habit : goal.title || say.category(goal.categoryId));

/** "Taxi: at most 8 times", or the user's own words. `habit` is its name, when the goal is about one. */
export const goalWords = (
  goal: Pick<MonthGoalData, 'kind' | 'direction' | 'target' | 'title' | 'categoryId'>,
  habit: string,
  say: Say,
): string => {
  if (goal.kind === 'words') {
    return goal.title;
  }
  const subject = subjectWords(goal, habit, say);
  const target = figureWords(goal.kind, goal.target, say);
  return goal.direction === 'atMost'
    ? say.t('review.goalAtMost', {subject, target})
    : say.t('review.goalAtLeast', {subject, target});
};

/** "5 of 8", "12 h of 40 h", "72%": how far it is. '' for own words, and before anything is noted. */
export const progressWords = (goal: Pick<MonthGoalData, 'kind' | 'target'>, value: number | null, say: Say): string => {
  if (goal.kind === 'words' || value === null) {
    return '';
  }
  if (goal.kind === 'habit') {
    return formatPercent(value);
  }
  // "5 of 8": the unit is in the goal's own line.
  return goal.kind === 'count'
    ? say.t('review.goalFigure', {value, target: goal.target})
    : say.t('review.goalFigure', {
        value: figureWords(goal.kind, value, say),
        target: figureWords(goal.kind, goal.target, say),
      });
};

/** How it stands, in a word or two. `over`: the month, or the week, has ended. */
export const standingWords = (direction: Bound, standing: Standing, over: boolean, {t}: Pick<Say, 't'>): string => {
  switch (standing) {
    case 'kept':
      return over ? t('review.kept') : t('review.reached');
    case 'missed':
      return over ? t('review.missed') : t('review.over');
    case 'onPace':
      return t('review.onPace');
    case 'offPace':
      return direction === 'atMost' ? t('review.tooFast') : t('review.behind');
    case 'open':
      return t('review.openGoal');
  }
};
