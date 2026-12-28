import {appendErrorLog} from '../../platform/errorLog';
import {readTimerActions, removeTimerActions} from '../timerWidget';
import {getAllUsers} from './userService';
import {TimeRuleError, startTimer, stopTimer, getRunningEntry} from './timeService';

/** One press on the timer widget, with the moment it was made. */
interface TimerAction {
  /** For a start, also the id its entry is saved under, so a replay after a crash saves it once. */
  id: string;
  type: 'start' | 'stop';
  /** Epoch milliseconds. */
  at: number;
  title: string;
  taskId: string;
  categoryId: string;
}

const isText = (value: unknown): value is string => typeof value === 'string';

/** Reads the queue; anything that is not a well-formed press is left out (and logged). @internal test */
export const parseTimerActions = (json: string): TimerAction[] => {
  let list: unknown;
  try {
    list = JSON.parse(json);
  } catch (error) {
    appendErrorLog(error, false);
    return [];
  }
  if (!Array.isArray(list)) {
    return [];
  }
  return list.filter((item): item is TimerAction => {
    const a = item as Partial<Record<keyof TimerAction, unknown>> | null; // narrowed field by field below
    const ok =
      !!a &&
      isText(a.id) &&
      a.id.length > 0 &&
      (a.type === 'start' || a.type === 'stop') &&
      Number.isFinite(a.at) &&
      isText(a.title) &&
      isText(a.taskId) &&
      isText(a.categoryId);
    if (!ok) {
      appendErrorLog(new Error('timer press dropped: not well formed'), false);
    }
    return ok;
  });
};

const apply = async (userId: string, action: TimerAction): Promise<void> => {
  // A clock set back since the press must not put it in the future.
  const at = Math.min(action.at, Date.now());
  if (action.type === 'stop') {
    const running = await getRunningEntry(userId);
    // The timer it stopped was stopped or replaced in the app since: nothing to stop.
    if (running && running.startAt <= at) {
      await stopTimer(userId, at);
    }
    return;
  }
  const subject = {title: action.title, categoryId: action.categoryId || null};
  const options = {id: action.id, startAt: at};
  try {
    await startTimer(userId, action.taskId ? {taskId: action.taskId} : subject, options);
  } catch (error) {
    if (!(error instanceof TimeRuleError)) {
      throw error;
    }
    // Its task or category is gone since the widget was drawn: the time is kept, under its own words.
    await startTimer(userId, {title: action.title}, options);
  }
};

const applyAll = async (): Promise<void> => {
  const actions = parseTimerActions(readTimerActions());
  if (actions.length === 0) {
    return;
  }
  const [user] = await getAllUsers();
  if (!user) {
    return; // kept until there is someone to save them for
  }
  for (const action of actions) {
    await apply(user.id, action);
    removeTimerActions([action.id]);
  }
};

let last: Promise<void> = Promise.resolve();

/**
 * Saves what was pressed on the timer widget, in order, each at the moment it was pressed. Safe to call
 * at any time and from anywhere: calls wait for one another. Never throws; a press that could not be
 * saved stays queued, with those after it, for the next time.
 */
export const applyTimerActions = (): Promise<void> => {
  last = last.then(applyAll).catch((error: unknown) => appendErrorLog(error, false));
  return last;
};
