import {getRunningEntries} from '../../src/data/services/timeService';
import type {TimeEntryData} from '../../src/domain/time';

/** The timer running now (the one started last, when several are), or null. */
export const getRunningEntry = async (userId: string): Promise<TimeEntryData | null> =>
  (await getRunningEntries(userId))[0] ?? null;
