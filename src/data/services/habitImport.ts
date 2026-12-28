import {nanoid} from 'nanoid';
import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';
import {Habit} from '../database/models/Habit';
import {HabitEntry} from '../database/models/HabitEntry';
import {assertUserId} from './assertUserId';
import {CATEGORY_SORT_STEP} from '../../domain/categoryOrder';
import {titleKey} from '../../domain/titleKey';
import type {LoopHabit} from '../backup/loop/loopHabits';

/** What an import did, for the screen to say. */
export interface BroughtHabits {
  /** Habits made. */
  habits: number;
  /** Days written, for new and known habits together. */
  days: number;
}

/**
 * Puts Loop's habits and their days in, in one write: all of it or none. A habit that is here already
 * (by its name, archived or not) is not made again and keeps its own settings; it only gets the days it
 * lacks. What was said here by hand stays. So the same file brought in twice changes nothing.
 */
export const bringHabits = async (
  userId: string,
  found: readonly LoopHabit[],
  now: number = Date.now(),
): Promise<BroughtHabits> => {
  assertUserId(userId, 'habit import');
  return database.write(async () => {
    const [known, entries] = await Promise.all([
      database.get<Habit>('habits').query(Q.where('user_id', userId), Q.sortBy('sort_order', Q.asc)).fetch(),
      database.get<HabitEntry>('habit_entries').query(Q.where('user_id', userId)).fetch(),
    ]);
    // Two habits of one name are two habits: each is matched once, in order.
    const byTitle = new Map<string, Habit[]>();
    for (const habit of known) {
      byTitle.set(titleKey(habit.title), [...(byTitle.get(titleKey(habit.title)) ?? []), habit]);
    }
    const said = new Map(entries.map(entry => [`${entry.habitId} ${entry.day}`, entry]));
    let sortOrder = known[known.length - 1]?.sortOrder ?? 0;

    const newHabits: Habit[] = [];
    const replaced: HabitEntry[] = [];
    const newDays: HabitEntry[] = [];
    for (const {fields, archived, days} of found) {
      const match = byTitle.get(titleKey(fields.title))?.shift();
      const habitId = match?.id ?? nanoid(24);
      if (!match) {
        sortOrder += CATEGORY_SORT_STEP;
        const place = sortOrder;
        newHabits.push(
          database.get<Habit>('habits').prepareCreate(habit => {
            habit._raw.id = habitId;
            Object.assign(habit, fields);
            habit.userId = userId;
            habit.categoryId = null;
            habit.icon = null;
            habit.timerBy = 'none';
            habit.timerTitle = '';
            habit.timerMinutes = 0;
            habit.takesMinutes = 0;
            habit.archivedAt = archived ? now : null;
            habit.sortOrder = place;
          }),
        );
      }
      for (const day of days) {
        const here = said.get(`${habitId} ${day.day}`);
        if (here) {
          const same = here.state === day.state && here.value === day.value && here.note === day.note;
          if (here.source !== 'import' || same) {
            continue;
          }
          replaced.push(here.prepareDestroyPermanently());
        }
        newDays.push(
          database.get<HabitEntry>('habit_entries').prepareCreate(entry => {
            Object.assign(entry, day);
            entry.userId = userId;
            entry.habitId = habitId;
            entry.source = 'import';
          }),
        );
      }
    }
    // One list, not a spread of thousands of arguments (as importService).
    await database.batch([...newHabits, ...replaced, ...newDays]);
    return {habits: newHabits.length, days: newDays.length};
  });
};
