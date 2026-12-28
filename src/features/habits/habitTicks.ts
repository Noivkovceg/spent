import {tickFromTimers} from '../../data/services/habitTimerTicks';
import {observeTables} from '../../data/services/tableChanges';
import {getAllUsers} from '../../data/services/userService';
import {todayIsoDay} from '../../domain/dates';
import {appendErrorLog} from '../../platform/errorLog';
import {whenSettled} from '../../platform/settled';
import {rerunProducers} from '../../pro/producers';

/**
 * What follows the habits by itself while the app runs: the time that is recorded ticks the habits that
 * go by a timer (also what was recorded while the app was closed, once at the start), and every change to
 * the habits or their days plans the reminders again, so none comes for what is done.
 */

const TICK_AFTER_MS = 400;
const PLAN_AFTER_MS = 800;

/** Starts both; returns the stop function. */
export const startHabitTicks = (): (() => void) => {
  let last: Promise<void> = Promise.resolve();
  // One after another: two at once would each tick from what they read before the other wrote.
  const tick = (): void => {
    last = last
      .then(async () => {
        const [user] = await getAllUsers();
        if (user) {
          await tickFromTimers(user.id, todayIsoDay());
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  };
  const ticking: ReturnType<typeof whenSettled> = whenSettled(tick, TICK_AFTER_MS, () => ticking.ask());
  // Emits at once too: that is the start's own pass.
  const time = observeTables(['time_entries', 'habits']).subscribe(ticking.ask);

  const planning = whenSettled(() => {
    rerunProducers().catch((error: unknown) => appendErrorLog(error, false));
  }, PLAN_AFTER_MS);
  // Not for what it emits at once: the start plans the reminders itself (App, startRecurringProducers).
  let begun = false;
  const days = observeTables(['habits', 'habit_entries']).subscribe(() => {
    if (begun) {
      planning.ask();
    }
    begun = true;
  });
  return () => {
    time.unsubscribe();
    days.unsubscribe();
    ticking.stop();
    planning.stop();
  };
};
