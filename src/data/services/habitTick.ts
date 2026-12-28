import {clearHabitEntry, getHabitEntry, setHabitEntry} from './habitService';
import {untickOf} from '../../domain/habitTap';
import type {HabitEntryData} from '../../domain/habits';
import type {IsoDay} from '../../domain/types';

/**
 * Ticks a habit on a day, by hand, or takes the tick back. Returns what was said of the day before, so it
 * can be put back (habitService.putBackHabitEntry). Ticking a ticked day, or the reverse, changes nothing.
 */
export const tickHabit = async (habitId: string, day: IsoDay, done: boolean): Promise<HabitEntryData | null> => {
  const was = await getHabitEntry(habitId, day);
  const isDone = was?.state === 'done';
  if (done && !isDone) {
    await setHabitEntry(habitId, day, {state: 'done', value: 1});
  } else if (!done && was && isDone) {
    if (untickOf(was) === 'missed') {
      await setHabitEntry(habitId, day, {state: 'missed', value: 0});
    } else {
      await clearHabitEntry(habitId, day);
    }
  }
  return was;
};
