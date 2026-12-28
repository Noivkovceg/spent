import type {Reminder} from './reminders';

/** The habits' reminders from `now` on, soonest first. */
export const habitReminders = async (_userId: string, _now: number): Promise<Reminder[]> => [];
