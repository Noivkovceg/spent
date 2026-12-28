import {getMonthReview} from '../data/services/goalService';
import {getMonthCounts} from '../data/services/reviewService';
import {getTasks} from '../data/services/taskService';
import {momentOfMinute} from '../domain/blocks';
import {shiftIsoDay, toDayKey} from '../domain/dates';
import {isWorthReviewing} from '../domain/monthFindings';
import {shiftPeriodKey} from '../domain/period';
import type {TaskData} from '../domain/time';
import type {IsoDay} from '../domain/types';
import {i18n} from '../i18n';
import {formatDisplayDate, formatMonthLabel} from '../platform/dateFormat';
import {currentPeriodFor, monthKeyNow} from './monthStart';
import type {Reminder} from './reminders';

/** When a task with a day and no time is reminded of: 09:00, as every other reminder. */
const MORNING = 9 * 60;
/** When the review of the month that ended is offered: early evening, with the day's work done. */
const REVIEW_MINUTE = 18 * 60;

/** When the task is, said on the day the reminder comes. */
const whenWords = (task: TaskData, day: IsoDay, firedOn: string): string => {
  const {t} = i18n;
  const time =
    task.startMinute === null ? null : formatDisplayDate(new Date(momentOfMinute(day, task.startMinute)), 'time');
  if (firedOn === day) {
    return time === null ? t('tasks.forToday') : t('tasks.todayAt', {time});
  }
  if (firedOn === shiftIsoDay(day, -1)) {
    return time === null ? t('tasks.forTomorrow') : t('tasks.tomorrowAt', {time});
  }
  const name = formatDisplayDate(day, 'weekdayDayMonth');
  return time === null ? t('tasks.forDay', {day: name}) : t('tasks.onDayAt', {day: name, time});
};

const reminderOf = (task: TaskData, now: number): Reminder[] => {
  if (task.doneAt !== null || task.parentId !== null || task.plannedDay === null || task.remindMinutes === null) {
    return [];
  }
  // By the wall clock: "1 day before" is the same time of day, also when the clocks change in between.
  const fireAtMs = momentOfMinute(task.plannedDay, (task.startMinute ?? MORNING) - task.remindMinutes);
  return fireAtMs <= now
    ? []
    : [
        {
          id: `task:${task.id}`,
          title: task.title,
          body: whenWords(task, task.plannedDay, toDayKey(new Date(fireAtMs))),
          fireAtMs,
          link: `zero://task?taskId=${encodeURIComponent(task.id)}`,
        },
      ];
};

/** The reminder to look back on a month, on the first day after it: only when there is something to see, and it is not done yet. */
const reviewReminder = async (userId: string, month: string, now: number): Promise<Reminder[]> => {
  const period = currentPeriodFor(month);
  const fireAtMs = momentOfMinute(period.next, REVIEW_MINUTE);
  if (fireAtMs <= now) {
    return [];
  }
  const [counts, review] = await Promise.all([getMonthCounts(userId, period), getMonthReview(userId, month)]);
  return !isWorthReviewing(counts) || (review?.finishedAt ?? null) !== null
    ? []
    : [
        {
          id: `review:${month}`,
          title: i18n.t('review.invite', {month: formatMonthLabel(period)}),
          body: i18n.t('review.remindBody'),
          fireAtMs,
          link: `zero://review?month=${month}`,
        },
      ];
};

/** The tasks' reminders and the monthly review's from `now` on, soonest first. */
export const taskReminders = async (userId: string, now: number): Promise<Reminder[]> => {
  const month = monthKeyNow(new Date(now));
  const [tasks, ...reviews] = await Promise.all([
    getTasks(userId, now),
    reviewReminder(userId, shiftPeriodKey(month, -1), now),
    reviewReminder(userId, month, now),
  ]);
  return [...tasks.flatMap(task => reminderOf(task, now)), ...reviews.flat()].sort((a, b) => a.fireAtMs - b.fireAtMs);
};
