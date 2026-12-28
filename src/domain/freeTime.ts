import {leftOf, momentOfMinute} from './blocks';
import {isKept, type HabitData, type HabitEntryData} from './habits';
import {MINUTE_MS, type Span, type TaskData} from './time';
import type {IsoDay} from './types';

/** The hours in which free time is worth pointing at, for someone who told the app nothing of their sleep. */
const FROM_MINUTE = 7 * 60;
const TO_MINUTE = 22 * 60;

/** The free stretches of a day, in order: its waking hours from `from` on, less everything that takes time. */
export const freeStretches = (day: IsoDay, busy: readonly Span[], from: number, leastMs: number): Span[] => {
  const start = Math.max(momentOfMinute(day, FROM_MINUTE), from);
  const end = momentOfMinute(day, TO_MINUTE);
  return end <= start ? [] : leftOf({start, end}, busy).filter(free => free.end - free.start >= leastMs);
};

/** Something small to do with a free stretch: a habit still open, or a task with no day. */
export type FreeTimeIdea = {kind: 'habit'; habit: HabitData; ms: number} | {kind: 'task'; task: TaskData; ms: number};

/** A task whose length nobody said is tried in half an hour. */
const TASK_MINUTES = 30;

/**
 * What could be done with free time, in the order to offer it: the habits not yet kept `day` that say
 * how long they take and are still owed, then the tasks of no day, starred ones first.
 */
export const freeTimeIdeas = (
  habits: readonly HabitData[],
  entries: readonly HabitEntryData[],
  tasks: readonly TaskData[],
  day: IsoDay,
  sinceOf: (perDays: number) => IsoDay,
): FreeTimeIdea[] => {
  const owed = habits.filter(habit => {
    const own = entries.filter(entry => entry.habitId === habit.id && entry.day <= day);
    // Said about today already, whatever was said: nothing to remind of.
    if (habit.takesMinutes <= 0 || habit.targetKind === 'atMost' || own.some(entry => entry.day === day)) {
      return false;
    }
    const since = sinceOf(habit.perDays);
    return own.filter(entry => entry.day >= since && isKept(habit, entry)).length < habit.times;
  });
  const open = tasks.filter(task => task.doneAt === null && task.plannedDay === null && task.parentId === null);
  return [
    ...owed.map(habit => ({kind: 'habit' as const, habit, ms: habit.takesMinutes * MINUTE_MS})),
    ...[...open]
      .sort((a, b) => Number(b.starred) - Number(a.starred) || a.sortOrder - b.sortOrder)
      .map(task => ({kind: 'task' as const, task, ms: (task.minutes ?? TASK_MINUTES) * MINUTE_MS})),
  ];
};

/** The first idea that fits, in the earliest stretch it fits in; null when nothing does. */
export const fitIdea = (
  ideas: readonly FreeTimeIdea[],
  stretches: readonly Span[],
): {idea: FreeTimeIdea; free: Span} | null => {
  for (const idea of ideas) {
    const free = stretches.find(stretch => stretch.end - stretch.start >= idea.ms);
    if (free) {
      return {idea, free};
    }
  }
  return null;
};
