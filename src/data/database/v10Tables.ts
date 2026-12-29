import {SCREEN_DAYS_USER_DAY_INDEX_SQL} from './indexes';
import {TIMESTAMP_COLUMNS, type TableDefinition} from './v5Tables';

/** Schema v10 (Spent): screen time. Defined once, shared by the schema and the migration, as v8's tables. */
export const V10_TABLES: readonly TableDefinition[] = [
  {
    // One day of the phone's use; at most one a day (screenTimeService). Android forgets its log after a week.
    name: 'screen_days',
    columns: [
      {name: 'user_id', type: 'string', isIndexed: true},
      {name: 'day', type: 'string'},
      {name: 'ms', type: 'number'},
      {name: 'unlocks', type: 'number'},
      // When it was in use and in which apps, packed (domain/screenTime): a day is always read whole.
      {name: 'spans', type: 'string'},
      {name: 'apps', type: 'string'},
      ...TIMESTAMP_COLUMNS,
    ],
    unsafeSql: sql => sql + SCREEN_DAYS_USER_DAY_INDEX_SQL,
  },
];
