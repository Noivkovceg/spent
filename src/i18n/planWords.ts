import type {TFunction} from 'i18next';
import {MINUTE_MS, hoursAndMinutes, type TaskData} from '../domain/time';
import {meantDay, type TaskRepeat} from '../domain/taskRepeat';
import type {IsoDay} from '../domain/types';
import {bitOf, EVERY_DAY, hasWeekday, weekdayOf, weekFrom, type WeekdayBits} from '../domain/weekdays';
import {formatDisplayDate, getWeekdayNames} from '../platform/dateFormat';
import {weekStartOffset, weekStartPreference} from '../platform/weekStart';

/** A task's plan in words: its days, its repeats, its length. Whole sentences, for the screens and the reminders. */

/** "Monday", "Monday and Thursday", "Monday, Tuesday and Thursday". @internal test */
export const listWords = (items: readonly string[], t: TFunction): string => {
  const last = items[items.length - 1];
  return last === undefined || items.length === 1
    ? (last ?? '')
    : t('tasks.listAnd', {list: items.slice(0, -1).join(', '), last});
};

/** The weekdays by name, in the order the user's week runs. */
export const weekdayWords = (days: WeekdayBits, t: TFunction): string => {
  const names = getWeekdayNames();
  return listWords(
    weekFrom(weekStartOffset(weekStartPreference.get()))
      .filter(weekday => hasWeekday(days, weekday))
      .map(weekday => names[weekday] ?? ''),
    t,
  );
};

/** "Every 2 weeks on Monday and Thursday", for a repeat that begins on `day`. */
export const repeatWords = (repeat: TaskRepeat, day: IsoDay, t: TFunction): string => {
  const count = repeat.every;
  switch (repeat.unit) {
    case 'day':
      return t('tasks.everyDays', {count});
    case 'week': {
      const days = repeat.days || bitOf(weekdayOf(day));
      return days === EVERY_DAY && count === 1
        ? t('tasks.everyDays', {count})
        : t('tasks.everyWeeks', {count, days: weekdayWords(days, t)});
    }
    case 'month': {
      const meant = repeat.days ?? meantDay(day);
      // Not every month has a 29th, 30th or 31st.
      return meant > 28 ? t('tasks.everyMonthsEnd', {count, day: meant}) : t('tasks.everyMonths', {count, day: meant});
    }
    case 'year':
      return t('tasks.everyYears', {count, date: formatDisplayDate(day, 'dayMonth')});
  }
};

/** A task's own repeat, or null for one that happens once. */
export const repeatOf = (task: Pick<TaskData, 'repeatEvery' | 'repeatUnit' | 'repeatDays'>): TaskRepeat | null =>
  task.repeatEvery === null || task.repeatUnit === null
    ? null
    : {every: task.repeatEvery, unit: task.repeatUnit, days: task.repeatDays};

/** "45 min", "1 h 30 min": minutes of a plan as ui/hooks/useFormatDuration writes a length of time. */
export const lengthWords = (minutes: number, t: TFunction): string => {
  const whole = hoursAndMinutes(minutes * MINUTE_MS);
  return whole.hours === 0
    ? t('time.minutes', {minutes: whole.minutes})
    : whole.minutes === 0
      ? t('time.hours', {hours: whole.hours})
      : t('time.hoursMinutes', whole);
};
