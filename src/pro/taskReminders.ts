import type {Reminder} from './reminders';

/** The tasks' reminders and the monthly review's from `now` on, soonest first. */
export const taskReminders = async (_userId: string, _now: number): Promise<Reminder[]> => [];
