import {shiftIsoDay} from './dates';
import {arrangeTasks, type TaskData} from './time';
import {reportPeriod} from './timeReport';
import type {IsoDay} from './types';

/** The whole to-do list by day, as its own page shows it. */

export const TASK_GROUPS = ['late', 'today', 'tomorrow', 'week', 'later', 'anyDay', 'done'] as const;
export type TaskGroup = (typeof TASK_GROUPS)[number];

/**
 * The tasks under each heading. "This week" is what is left of the user's week after tomorrow, so
 * nothing is under two headings; those with no day keep the order the user gave them.
 */
export const groupTasks = (
  tasks: readonly TaskData[],
  today: IsoDay,
  weekOffset: number,
): Record<TaskGroup, TaskData[]> => {
  const {now, later, done} = arrangeTasks(tasks, today);
  const tomorrow = shiftIsoDay(today, 1);
  const nextWeek = reportPeriod('week', 0, today, {weekOffset, monthStartDay: 1}).period.next;
  const dayOf = (task: TaskData): string => task.plannedDay ?? '';
  return {
    late: now.filter(task => task.plannedDay !== null && task.plannedDay < today),
    today: now.filter(task => task.plannedDay === today),
    tomorrow: later.filter(task => dayOf(task) === tomorrow),
    week: later.filter(task => dayOf(task) > tomorrow && dayOf(task) < nextWeek),
    later: later.filter(task => dayOf(task) > tomorrow && dayOf(task) >= nextWeek),
    anyDay: now.filter(task => task.plannedDay === null),
    done,
  };
};

/** Work on a task next to what was planned for it. */
export interface TaskProgress {
  stepsDone: number;
  steps: number;
  /** Time spent on it by now, in ms. */
  usedMs: number;
}

/** `list` with the item at `from` moved to `to`. */
export const movedTo = <T>(list: readonly T[], from: number, to: number): T[] => {
  const moved = [...list];
  const [item] = moved.splice(from, 1);
  if (item === undefined) {
    return moved;
  }
  moved.splice(Math.max(0, Math.min(moved.length, to)), 0, item);
  return moved;
};
