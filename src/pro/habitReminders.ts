import {i18n} from '../i18n';
import {applyHabitActions} from '../data/services/habitActions';
import {getHabitEntries, getHabits} from '../data/services/habitService';
import {momentOfMinute} from '../domain/blocks';
import {formatDate, shiftIsoDay} from '../domain/dates';
import {habitOnDay, lookBack} from '../domain/habitDays';
import type {IsoDay} from '../domain/types';
import {fallsOn} from '../domain/weekdays';
import type {Reminder} from './reminders';

/** How far ahead they are planned; the app plans again each time it is opened, and after every tick. */
const DAYS_AHEAD = 14;

/**
 * The habits' reminders from `now` on, soonest first: each at its time on its weekdays, unless the habit
 * is already kept that day, by a tick or by enough of them around it.
 */
export const habitReminders = async (userId: string, now: number): Promise<Reminder[]> => {
  const habits = (await getHabits(userId)).flatMap(habit =>
    habit.reminderMinute === null ? [] : [{habit, minute: habit.reminderMinute}],
  );
  if (habits.length === 0) {
    return [];
  }
  // What was ticked on the home screen while the app was closed needs no reminder either.
  await applyHabitActions();
  const today = formatDate(now) as IsoDay; // formatDate's default shape is YYYY-MM-DD
  const entries = await getHabitEntries(
    userId,
    shiftIsoDay(today, -Math.max(...habits.map(({habit}) => lookBack(habit)))),
    today,
  );
  const days = Array.from({length: DAYS_AHEAD}, (_, i) => shiftIsoDay(today, i));
  return habits
    .flatMap(({habit, minute}) => {
      const own = entries.filter(entry => entry.habitId === habit.id);
      return days
        .filter(day => fallsOn(habit.reminderDays, day) && habitOnDay(habit, own, day).left)
        .map((day): Reminder => ({
          id: `habit:${habit.id}:${day}`,
          title: habit.title,
          body: habit.question || i18n.t('habits.reminderQuestion'),
          fireAtMs: momentOfMinute(day, minute),
          link: `zero://habit?habitId=${encodeURIComponent(habit.id)}`,
          // A number has to be said in the app.
          ...(habit.kind === 'yesNo' ? {habit: {id: habit.id, day, done: i18n.t('habits.done')}} : {}),
        }));
    })
    .filter(reminder => reminder.fireAtMs > now)
    .sort((a, b) => a.fireAtMs - b.fireAtMs);
};
