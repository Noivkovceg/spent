import {clearHabitEntry, getHabitEntries, getHabits, setHabitEntry} from './habitService';
import {getEntriesIn} from './timeService';
import {shiftIsoDay} from '../../domain/dates';
import {timedValues} from '../../domain/habitTimers';
import {daySpan} from '../../domain/time';
import type {IsoDay} from '../../domain/types';

/** How far back a correction of the time still corrects a tick. */
const DAYS = 31;

/**
 * Ticks and unticks the habits that go by a timer, for the last days up to `today`, by the time that is
 * recorded now. Only its own ticks are ever changed or taken back: what was said by hand, and what came
 * from Loop, stays. Returns how many days it changed.
 */
export const tickFromTimers = async (userId: string, today: IsoDay, now: number = Date.now()): Promise<number> => {
  const habits = (await getHabits(userId)).filter(habit => habit.timerBy !== 'none');
  if (habits.length === 0) {
    return 0;
  }
  const from = shiftIsoDay(today, 1 - DAYS);
  const days = Array.from({length: DAYS}, (_, i) => shiftIsoDay(from, i));
  const [timed, said] = await Promise.all([
    getEntriesIn(userId, {start: daySpan(from).start, end: daySpan(today).end}),
    getHabitEntries(userId, from, today),
  ]);
  const saidOn = new Map(said.map(entry => [`${entry.habitId} ${entry.day}`, entry]));
  let changed = 0;
  for (const habit of habits) {
    const values = timedValues(habit, timed, days, now);
    for (const [i, day] of days.entries()) {
      const value = values[i] ?? null;
      const entry = saidOn.get(`${habit.id} ${day}`);
      if (entry && entry.source !== 'timer') {
        continue;
      }
      if (value === null && entry) {
        await clearHabitEntry(habit.id, day, 'timer');
        changed++;
      } else if (value !== null && entry?.value !== value) {
        // False when it was said by hand since it was read: then that stands.
        changed += (await setHabitEntry(habit.id, day, {state: 'done', value, source: 'timer'})) ? 1 : 0;
      }
    }
  }
  return changed;
};
