import type {HabitData} from './habits';
import {MINUTE_MS, coveredPerDay, type TimeEntryData} from './time';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';

/** The timed sessions a habit goes by: those with its title, or those in its category. */
const goesBy = (
  habit: Pick<HabitData, 'title' | 'timerBy' | 'timerTitle' | 'categoryId'>,
  entry: Pick<TimeEntryData, 'title' | 'categoryId'>,
): boolean => {
  if (habit.timerBy === 'category') {
    return habit.categoryId !== null && entry.categoryId === habit.categoryId;
  }
  return habit.timerBy === 'title' && titleKey(entry.title) === titleKey(habit.timerTitle || habit.title);
};

/**
 * What the timers say of a habit on each of `days`: the value its tick has, or null for no tick. A yes
 * or no is ticked once its minutes are reached; a number is the minutes themselves. A session over
 * midnight counts for each day its own part.
 */
export const timedValues = (
  habit: Pick<HabitData, 'title' | 'timerBy' | 'timerTitle' | 'categoryId' | 'timerMinutes' | 'kind'>,
  entries: readonly TimeEntryData[],
  days: readonly IsoDay[],
  now: number,
): Array<number | null> =>
  coveredPerDay(
    entries.filter(entry => goesBy(habit, entry)),
    days,
    now,
  ).map(ms => {
    const minutes = Math.floor(ms / MINUTE_MS);
    if (habit.kind === 'number') {
      return minutes > 0 ? minutes : null;
    }
    return ms > 0 && minutes >= habit.timerMinutes ? 1 : null;
  });
