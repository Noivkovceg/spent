import {useCallback, useMemo, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getHabitEntries, getHabits} from '../../../data/services/habitService';
import {getTasks} from '../../../data/services/taskService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import type {CalendarDay} from '../../../domain/calendarDay';
import {shiftIsoDay} from '../../../domain/dates';
import {fitIdea, freeStretches, freeTimeIdeas, type FreeTimeIdea} from '../../../domain/freeTime';
import {MINUTE_MS} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {appendErrorLog} from '../../../platform/errorLog';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';

const TABLES: readonly WatchedTable[] = ['habits', 'habit_entries', 'tasks'];
/** A shorter gap is a breath between two things, not free time; and the idea needs room to be read. */
const LEAST_MS = 45 * MINUTE_MS;
/** What is offered starts on a round five minutes. */
const STEP_MS = 5 * MINUTE_MS;

export interface PlacedIdea {
  idea: FreeTimeIdea;
  /** When it would start. */
  at: number;
  /** The end of the free stretch. */
  until: number;
}

/**
 * Something small for the first long enough free stretch of today or tomorrow: a habit still open, or a
 * task of no day. Null on other days, when nothing fits, or while `off`.
 */
export const useFreeTimeIdea = (
  picture: CalendarDay | null,
  day: IsoDay,
  today: IsoDay,
  now: number,
  off: boolean,
): PlacedIdea | null => {
  const userId = useAppSelector(selectUserId);
  const wanted = !off && (day === today || day === shiftIsoDay(today, 1));
  const [found, setFound] = useState<{day: IsoDay; ideas: readonly FreeTimeIdea[]} | null>(null);
  const request = useRef(0);
  const read = useCallback(() => {
    if (!userId || !wanted) {
      return;
    }
    const mine = ++request.current;
    const load = async (): Promise<FreeTimeIdea[]> => {
      const [habits, tasks] = await Promise.all([getHabits(userId), getTasks(userId, Number.MAX_SAFE_INTEGER)]);
      const longest = Math.max(1, ...habits.map(habit => habit.perDays));
      const entries = await getHabitEntries(userId, shiftIsoDay(day, 1 - longest), day);
      return freeTimeIdeas(habits, entries, tasks, day, perDays => shiftIsoDay(day, 1 - perDays));
    };
    load()
      .then(ideas => {
        if (mine === request.current) {
          setFound({day, ideas});
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId, wanted, day]);
  useFreshWhileFocused(read, TABLES);

  const ideas = wanted && found?.day === day ? found.ideas : null;
  // A quarter of an hour at a time: an idea that moved every minute would never be tapped.
  const from = Math.floor(now / (3 * STEP_MS)) * 3 * STEP_MS;
  return useMemo(() => {
    if (!ideas || !picture || picture.done.some(thing => thing.kind === 'entry' && thing.entry.endAt === null)) {
      return null; // a timer is running: there is something to do already
    }
    const busy = [...picture.blocks, ...picture.done, ...picture.plans];
    const fits = fitIdea(ideas, freeStretches(day, busy, from, LEAST_MS));
    return fits ? {idea: fits.idea, at: Math.ceil(fits.free.start / STEP_MS) * STEP_MS, until: fits.free.end} : null;
  }, [ideas, picture, day, from]);
};
