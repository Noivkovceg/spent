import {appendErrorLog} from '../../platform/errorLog';
import {readTimerActions, removeTimerActions} from '../timerWidget';
import {getAllUsers} from './userService';
import {TimeRuleError, getRunningEntries, getTimeEntryById, resumeTimer, startTimer, stopTimer} from './timeService';

const TYPES = ['start', 'stop', 'resume'] as const;

/** One press on the timer widget, with the moment it was made. */
interface TimerAction {
  /** For a start, also the id its entry is saved under, so a replay after a crash saves it once. */
  id: string;
  type: (typeof TYPES)[number];
  /** Epoch milliseconds. */
  at: number;
  title: string;
  taskId: string;
  categoryId: string;
  /** Which timer to stop or to go on with; left out on a press made before several could run: the last one. */
  entryId?: string;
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
      TYPES.some(type => type === a.type) &&
      Number.isFinite(a.at) &&
      isText(a.title) &&
      isText(a.taskId) &&
      isText(a.categoryId) &&
      (a.entryId === undefined || isText(a.entryId));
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
    const running = await getRunningEntries(userId);
    const meant = action.entryId ? running.find(entry => entry.id === action.entryId) : running[0];
    // The timer it stopped was stopped in the app since: nothing to stop.
    if (meant && meant.startAt <= at) {
      await stopTimer(userId, at, meant.id);
    }
    return;
  }
  if (action.type === 'resume') {
    // Deleted in the app since, or never stopped: nothing to go on with.
    if ((await getTimeEntryById(action.entryId ?? ''))?.endAt) {
      await resumeTimer(action.entryId ?? '');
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
