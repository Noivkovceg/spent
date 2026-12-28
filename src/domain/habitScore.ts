import type {HabitDays, HabitRule} from './habitDays';

/**
 * A habit's strength, as Loop Habit Tracker counts it: each day moves the score a little towards what
 * was kept lately, so one missed day costs little and weeks of keeping it build it up. After 13 days
 * without a daily habit half of its strength is gone; a habit asked less often moves more slowly.
 */
const HALF_LIFE = 13;

/** How much of the day before a day keeps. */
const keptFrom = (rule: Pick<HabitRule, 'times' | 'perDays'>): number =>
  0.5 ** (Math.sqrt(rule.times / rule.perDays) / HALF_LIFE);

/** What a day counts for, 0 to 1, by what the last days had together. */
const valueOf = (rule: HabitRule, sum: number, wanted: number): number => {
  if (rule.kind === 'yesNo') {
    return Math.min(1, sum / wanted);
  }
  if (rule.targetKind === 'atLeast') {
    return rule.target > 0 ? Math.min(1, sum / rule.target) : 1;
  }
  // At most: all of it up to the limit, none of it at twice the limit.
  return rule.target > 0 ? Math.min(1, Math.max(0, 2 - sum / rule.target)) : sum > 0 ? 0 : 1;
};

/** The score after each of the habit's days, 0 to 1, in their order. A skipped day leaves it as it was. */
export const habitScores = (rule: HabitRule, days: HabitDays): number[] => {
  const m = keptFrom(rule);
  // A yes or no asked less than daily is looked at over two rounds, so a week's day moved by one costs nothing.
  const rounds = rule.kind === 'yesNo' && rule.times < rule.perDays ? 2 : 1;
  const window = rule.perDays * rounds;
  const wanted = rule.times * rounds;
  // Nothing done yet is no strength at all, but a limit is kept until it is broken.
  let score = rule.kind === 'number' && rule.targetKind === 'atMost' ? 1 : 0;
  let sum = 0;
  return days.amounts.map((amount, at) => {
    sum += amount - (days.amounts[at - window] ?? 0);
    if (days.marks[at] !== 'skipped') {
      score = score * m + valueOf(rule, sum, wanted) * (1 - m);
    }
    return score;
  });
};

/**
 * How many days of history the score on a list needs: past this, what came before weighs under a
 * thousandth, so a list need not read ten years of days for each habit.
 */
export const daysForScore = (rule: Pick<HabitRule, 'times' | 'perDays'>): number =>
  Math.ceil((10 * HALF_LIFE) / Math.sqrt(Math.min(1, rule.times / rule.perDays))) + 2 * rule.perDays;
