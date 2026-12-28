import {TIME_ENTRIES_USER_START_INDEX_SQL} from './indexes';
import {TIMESTAMP_COLUMNS, type TableDefinition} from './v5Tables';

/**
 * Schema v7 (Spent, stage 1): tasks, and the time spent on them. Defined once, shared by the schema
 * (a fresh install) and the migration (an upgrade), so both make the same tables.
 */

/** The user's one category list serves money and time: a task or a timer may name an expense category. */
const CATEGORY_COLUMN = {name: 'category_id', type: 'string', isOptional: true, isIndexed: true} as const;

export const V7_TABLES: readonly TableDefinition[] = [
  {
    // Something to do. Done when `done_at` is set.
    name: 'tasks',
    columns: [
      {name: 'user_id', type: 'string', isIndexed: true},
      {name: 'title', type: 'string'},
      {name: 'note', type: 'string'},
      CATEGORY_COLUMN,
      // The day it is planned for, 'YYYY-MM-DD'; null: any day.
      {name: 'planned_day', type: 'string', isOptional: true, isIndexed: true},
      {name: 'done_at', type: 'number', isOptional: true, isIndexed: true},
      {name: 'sort_order', type: 'number'},
      ...TIMESTAMP_COLUMNS,
    ],
  },
  {
    // One stretch of time, timed or typed in. Epoch milliseconds: a timer counts through a clock change.
    name: 'time_entries',
    columns: [
      {name: 'user_id', type: 'string', isIndexed: true},
      // The task it was spent on; null for time with no task.
      {name: 'task_id', type: 'string', isOptional: true, isIndexed: true},
      // Its own words, '' while nobody has said what it was. A task's entry carries the task's title.
      {name: 'title', type: 'string'},
      CATEGORY_COLUMN,
      {name: 'start_at', type: 'number'},
      // Null while the timer runs.
      {name: 'end_at', type: 'number', isOptional: true, isIndexed: true},
      ...TIMESTAMP_COLUMNS,
    ],
    unsafeSql: sql => sql + TIME_ENTRIES_USER_START_INDEX_SQL,
  },
];

/** What the user was doing when they paid: the time entry the expense belongs to, or null. */
export const EXPENSES_TIME_ENTRY_COLUMN = {
  name: 'time_entry_id',
  type: 'string',
  isOptional: true,
  isIndexed: true,
} as const;
