import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';

/** What a person puts in day by day: payments, timed entries and habit marks. */
const DAILY_TABLES = ['expenses', 'time_entries', 'habit_entries'] as const;

/** How many records there are, counting no further than `limit`: a year of them costs no more than a month. */
export const countRecordsUpTo = async (limit: number): Promise<number> => {
  let found = 0;
  for (const table of DAILY_TABLES) {
    if (found < limit) {
      // Ids, not fetchCount: SQLite would count the whole table and apply the limit to the one-row answer.
      found += (
        await database
          .get(table)
          .query(Q.take(limit - found))
          .fetchIds()
      ).length;
    }
  }
  return found;
};
