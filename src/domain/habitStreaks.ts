import {dayNumberOf, dayOfNumber} from './dayNumber';
import {isKeptMark, type HabitDays} from './habitDays';
import type {IsoDay} from './types';

/** Days in a row a habit was kept, both ends in it. */
export interface Streak {
  first: IsoDay;
  last: IsoDay;
  length: number;
}

/** Every streak, oldest first. A skipped day does not break one; it cannot begin or end one either. */
export const habitStreaks = ({first, marks}: HabitDays): Streak[] => {
  const streaks: Streak[] = [];
  let begin: number | null = null;
  let last = 0;
  const close = (): void => {
    if (begin !== null) {
      streaks.push({first: dayOfNumber(first + begin), last: dayOfNumber(first + last), length: last - begin + 1});
      begin = null;
    }
  };
  marks.forEach((mark, at) => {
    if (isKeptMark(mark)) {
      begin ??= at;
      last = at;
    } else if (mark !== 'skipped') {
      close();
    }
  });
  close();
  return streaks;
};

/** The longest ones, the longest first; of two as long, the later one. */
export const bestStreaks = (streaks: readonly Streak[], count: number): Streak[] =>
  [...streaks].sort((a, b) => b.length - a.length || (a.last < b.last ? 1 : -1)).slice(0, count);

/** The streak still going on `today`, which may itself still be open; null when there is none. */
export const currentStreak = (days: HabitDays, today: IsoDay): Streak | null => {
  const streak = habitStreaks(days).pop();
  if (!streak) {
    return null;
  }
  const from = dayNumberOf(streak.last) - days.first + 1;
  const end = dayNumberOf(today) - days.first;
  const open = days.marks.slice(from).every((mark, i) => mark === 'skipped' || (mark === 'none' && from + i === end));
  return open ? streak : null;
};
