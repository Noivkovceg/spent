/** A goal in words (Spent, stage 4): what it is, how far it is and how it stands. */
import {i18n} from '../../../../src/i18n';
import type {MonthGoalData} from '../../../../src/domain/goals';
import type {Say} from '../../../../src/features/review/findingText';
import {goalWords, progressWords, standingWords, subjectWords} from '../../../../src/features/review/goalText';

const say: Say = {
  t: i18n.t,
  amount: value => `€${value}`,
  length: ms => `${ms / 3_600_000} h`,
  category: () => 'Transport',
};
const goal = (over: Partial<MonthGoalData>): MonthGoalData => ({
  id: 'g1',
  userId: 'u1',
  month: '2026-12',
  kind: 'count',
  direction: 'atMost',
  title: 'Taxi',
  categoryId: 'ride',
  habitId: null,
  target: 8,
  baseline: 14,
  doneAt: null,
  sortOrder: 0,
  ...over,
});

it('names what it is about and how much of it', () => {
  expect(goalWords(goal({}), '', say)).toBe('Taxi: at most 8 times');
  expect(goalWords(goal({kind: 'money', target: 50, title: ''}), '', say)).toBe('Transport: at most €50');
  expect(goalWords(goal({kind: 'time', direction: 'atLeast', target: 2400, title: 'Study'}), '', say)).toBe(
    'Study: at least 40 h',
  );
  expect(goalWords(goal({kind: 'habit', direction: 'atLeast', target: 80, title: 'Read'}), 'Reading', say)).toBe(
    'Reading: at least 80%',
  );
  expect(goalWords(goal({kind: 'words', title: 'Cook at home'}), '', say)).toBe('Cook at home');
  expect(subjectWords(goal({title: ''}), '', say)).toBe('Transport');
});

it('says how far it is in the measure of the goal', () => {
  expect(progressWords(goal({}), 5, say)).toBe('5 of 8');
  expect(progressWords(goal({kind: 'money', target: 50}), 20, say)).toBe('€20 of €50');
  expect(progressWords(goal({kind: 'time', target: 2400}), 720, say)).toBe('12 h of 40 h');
  expect(progressWords(goal({kind: 'habit', target: 80}), 72, say)).toBe('72%');
  expect(progressWords(goal({kind: 'habit', target: 80}), null, say)).toBe('');
  expect(progressWords(goal({kind: 'words'}), null, say)).toBe('');
});

it('a goal that is settled reads differently while the month still runs', () => {
  const stands = (
    ...[direction, standing, over]: ['atMost' | 'atLeast', Parameters<typeof standingWords>[1], boolean]
  ) => standingWords({direction, isAverage: false}, standing, over, say);
  expect(stands('atLeast', 'kept', false)).toBe('Reached');
  expect(stands('atLeast', 'kept', true)).toBe('Kept');
  expect(stands('atMost', 'missed', false)).toBe('Over the goal');
  expect(stands('atMost', 'missed', true)).toBe('Not kept');
  expect(stands('atMost', 'onPace', false)).toBe('On pace');
  expect(stands('atMost', 'offPace', false)).toBe('Faster than the goal allows');
  expect(stands('atLeast', 'offPace', false)).toBe('Behind the pace');
  expect(stands('atLeast', 'open', false)).toBe('Not done yet');
  // An average over its goal is over it: it is not spent faster than it may be.
  expect(standingWords({direction: 'atMost', isAverage: true}, 'offPace', false, say)).toBe('Over the goal');
});
