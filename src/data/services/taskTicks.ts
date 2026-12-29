import {z} from 'zod';
import {appendErrorLog} from '../../platform/errorLog';
import {readTaskTicks, removeTaskTicks} from '../boards';
import {getTaskById, setTaskDone} from './taskService';

/** One task ticked on the home screen, or opened again there. */
const tickSchema = z.object({
  id: z.string().min(1),
  taskId: z.string().min(1),
  done: z.boolean(),
  /** When it was pressed (epoch ms): a task ticked off at night is done that day, not on the next. */
  at: z.number().positive(),
});

type TaskTick = z.infer<typeof tickSchema>;

/** Reads the queue; anything that is not a well-formed tick is left out (and logged). */
const parseTicks = (json: string): TaskTick[] => {
  let list: unknown;
  try {
    list = JSON.parse(json);
  } catch (error) {
    appendErrorLog(error, false);
    return [];
  }
  return (Array.isArray(list) ? list : []).flatMap(item => {
    const read = tickSchema.safeParse(item);
    if (!read.success) {
      appendErrorLog(new Error('task tick dropped: not well formed'), false);
    }
    return read.success ? [read.data] : [];
  });
};

const applyAll = async (): Promise<number> => {
  const ticks = parseTicks(readTaskTicks());
  for (const {id, taskId, done, at} of ticks) {
    // Deleted since it was ticked: there is nothing to save.
    if (await getTaskById(taskId)) {
      // A clock set back since the press must not put it in the future.
      await setTaskDone(taskId, done, Math.min(at, Date.now()));
    }
    removeTaskTicks([id]);
  }
  return ticks.length;
};

let last: Promise<number> = Promise.resolve(0);

/**
 * Saves the tasks ticked on the home screen, in order. Safe to call at any time and from anywhere: calls
 * wait for one another. Never throws; a tick that could not be saved stays queued, with those after it,
 * for the next time. Returns how many it dealt with.
 */
export const applyTaskTicks = (): Promise<number> => {
  last = last.then(applyAll).catch((error: unknown) => {
    appendErrorLog(error, false);
    return 0;
  });
  return last;
};
