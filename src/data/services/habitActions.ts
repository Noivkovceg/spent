import {z} from 'zod';
import {appendErrorLog} from '../../platform/errorLog';
import {isCalendarDay} from '../../domain/dates';
import {readHabitActions, removeHabitActions} from '../habitWidget';
import {getHabitById} from './habitService';
import {tickHabit} from './habitTick';

/** One press on the habits widget, or on Done under a habit's reminder. */
const actionSchema = z.object({
  id: z.string().min(1),
  habitId: z.string().min(1),
  /** The day it was pressed for, which may be over by the time it is saved. */
  day: z.string().refine(isCalendarDay),
  done: z.boolean(),
});

type HabitAction = z.infer<typeof actionSchema>;

/** Reads the queue; anything that is not a well-formed press is left out (and logged). */
const parseActions = (json: string): HabitAction[] => {
  let list: unknown;
  try {
    list = JSON.parse(json);
  } catch (error) {
    appendErrorLog(error, false);
    return [];
  }
  return (Array.isArray(list) ? list : []).flatMap(item => {
    const read = actionSchema.safeParse(item);
    if (!read.success) {
      appendErrorLog(new Error('habit press dropped: not well formed'), false);
    }
    return read.success ? [read.data] : [];
  });
};

const applyAll = async (): Promise<number> => {
  const actions = parseActions(readHabitActions());
  for (const {id, habitId, day, done} of actions) {
    const habit = await getHabitById(habitId);
    // Deleted, or given a number to say instead, since the press: there is nothing to tick.
    if (habit?.kind === 'yesNo') {
      await tickHabit(habitId, day, done);
    }
    removeHabitActions([id]);
  }
  return actions.length;
};

let last: Promise<number> = Promise.resolve(0);

/**
 * Saves what was pressed on the habits widget and on the reminders' Done, in order. Safe to call at any
 * time and from anywhere: calls wait for one another. Never throws; a press that could not be saved stays
 * queued, with those after it, for the next time. Returns how many it dealt with.
 */
export const applyHabitActions = (): Promise<number> => {
  last = last.then(applyAll).catch((error: unknown) => {
    appendErrorLog(error, false);
    return 0;
  });
  return last;
};
