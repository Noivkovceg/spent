import {useCallback, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getHabitEntries, getHabits} from '../../../data/services/habitService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {shiftIsoDay} from '../../../domain/dates';
import {habitDays, habitOnDay, type HabitDays, type HabitOnDay} from '../../../domain/habitDays';
import {daysForScore, habitScores} from '../../../domain/habitScore';
import type {HabitData, HabitEntryData} from '../../../domain/habits';
import type {IsoDay} from '../../../domain/types';
import {appendErrorLog} from '../../../platform/errorLog';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';

const TABLES: readonly WatchedTable[] = ['habits', 'habit_entries'];

/** A habit as the lists show it. */
export interface HabitItem {
  habit: HabitData;
  /** 0 to 1, on `day`. */
  strength: number;
  days: HabitDays | null;
  /** What was said, by day. */
  said: ReadonlyMap<IsoDay, HabitEntryData>;
  /** How it stands on `day`. */
  onDay: HabitOnDay;
}

export interface HabitList {
  day: IsoDay;
  habits: readonly HabitItem[];
  archived: readonly HabitData[];
}

const itemOf = (habit: HabitData, entries: readonly HabitEntryData[], day: IsoDay): HabitItem => {
  const days = habitDays(habit, entries, day);
  return {
    habit,
    strength: days ? (habitScores(habit, days).pop() ?? 0) : 0,
    days,
    said: new Map(entries.map(entry => [entry.day, entry])),
    onDay: habitOnDay(habit, entries, day),
  };
};

const readHabits = async (userId: string, day: IsoDay): Promise<HabitList> => {
  const all = await getHabits(userId, true);
  const habits = all.filter(habit => habit.archivedAt === null);
  const byHabit = new Map<string, HabitEntryData[]>(habits.map(habit => [habit.id, []]));
  if (habits.length > 0) {
    for (const entry of await getHabitEntries(userId, shiftIsoDay(day, -Math.max(...habits.map(daysForScore))), day)) {
      byHabit.get(entry.habitId)?.push(entry);
    }
  }
  return {
    day,
    habits: habits.map(habit => itemOf(habit, byHabit.get(habit.id) ?? [], day)),
    archived: all.filter(habit => habit.archivedAt !== null),
  };
};

/** The habits as they stand on `day`, read again after every change; null until the first read. */
export const useHabits = (day: IsoDay): HabitList | null => {
  const userId = useAppSelector(selectUserId);
  const [list, setList] = useState<HabitList | null>(null);
  const request = useRef(0);
  const read = useCallback(() => {
    if (!userId) {
      return;
    }
    const mine = ++request.current;
    readHabits(userId, day)
      .then(found => {
        if (mine === request.current) {
          setList(found);
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId, day]);
  useFreshWhileFocused(read, TABLES);
  // Another day's ticks are never shown under this day's name while it loads.
  return list?.day === day ? list : null;
};
