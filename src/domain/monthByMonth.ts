import type {GoalRows} from './goalProgress';
import {keptShare} from './habits';
import {daysOf, periodHas, type Period} from './period';
import {screenPerDay} from './screenTime';
import {coveredPerDay} from './time';
import type {IsoDay} from './types';

/** Months side by side in everything but money: the time recorded, the phone, the habits. Pure. */

export interface MonthFigures {
  /** The time recorded; two things at once count once. */
  ms: number;
  /** An average day with the phone; null when none of its days is known. */
  phoneMs: number | null;
  /** How much of what the habits asked for was kept, 0 to 1; null when nothing was asked long enough. */
  kept: number | null;
}

/** A habit asked for less long than this says nothing about a month. */
const LEAST_HABIT_DAYS = 7;

/** How much of what the habits asked for was kept over `days`; today is left to the caller. */
export const keptIn = (
  {habits, habitEntries}: Pick<GoalRows, 'habits' | 'habitEntries'>,
  days: readonly IsoDay[],
): number | null => {
  const shares = habits.flatMap(habit => {
    const own = habitEntries.filter(entry => entry.habitId === habit.id);
    const [first] = own.map(({day}) => day).sort();
    const asked = first === undefined || habit.archivedAt !== null ? [] : days.filter(day => day >= first);
    const share = asked.length < LEAST_HABIT_DAYS ? null : keptShare(habit, own, asked);
    return share === null ? [] : [share];
  });
  return shares.length === 0 ? null : shares.reduce((sum, share) => sum + share, 0) / shares.length;
};

/** The figures of each month, in the order given. Today is not over, so no habit is held against it. */
export const monthByMonth = (rows: GoalRows, periods: readonly Period[], today: IsoDay, now: number): MonthFigures[] =>
  periods.map(period => {
    const days = daysOf(period).filter(day => day <= today);
    return {
      ms: coveredPerDay(rows.entries, days, now).reduce((sum, ms) => sum + ms, 0),
      phoneMs: screenPerDay(
        rows.screen.filter(({day}) => periodHas(period, day)),
        '',
        today,
      ),
      kept: keptIn(
        rows,
        days.filter(day => day < today),
      ),
    };
  });
