import {
  BLOCKS_USER_DAY_INDEX_SQL,
  HABIT_ENTRIES_HABIT_DAY_INDEX_SQL,
  HABIT_ENTRIES_USER_DAY_INDEX_SQL,
} from './indexes';
import {TIMESTAMP_COLUMNS, type TableDefinition} from './v5Tables';

/**
 * Schema v8 (Spent, stages 2 to 4): time blocks, habits, goals and monthly reviews, and what a task
 * needs to be planned. Defined once, shared by the schema (a fresh install) and the migration (an
 * upgrade), so both make the same tables.
 */

/** One of the user's expense categories: money, time, blocks, habits and goals share the one list. */
const CATEGORY_COLUMN = {name: 'category_id', type: 'string', isOptional: true, isIndexed: true} as const;
const USER_COLUMN = {name: 'user_id', type: 'string', isIndexed: true} as const;

export const V8_TABLES: readonly TableDefinition[] = [
  {
    // The weekly schedule: "Work, Monday to Friday, 9:00 to 18:00". A block is background, not a task:
    // its time is never added to the time of tasks.
    name: 'block_rules',
    columns: [
      USER_COLUMN,
      {name: 'title', type: 'string'},
      CATEGORY_COLUMN,
      {name: 'color', type: 'string'},
      // Which weekdays it starts on, as bits: Sunday 1, Monday 2, Tuesday 4 … Saturday 64.
      {name: 'days', type: 'number'},
      // Minutes after local midnight. An end at or before the start is on the next day (Sleep, 23:00 to 7:00).
      {name: 'start_minute', type: 'number'},
      {name: 'end_minute', type: 'number'},
      // First and last day it applies, 'YYYY-MM-DD'. Changing a rule ends it and starts another, so the past stays.
      {name: 'from_day', type: 'string'},
      {name: 'until_day', type: 'string', isOptional: true},
      ...TIMESTAMP_COLUMNS,
    ],
  },
  {
    // What a block really was on one day: a correction of a rule's block (rule_id), or one with no rule.
    name: 'blocks',
    columns: [
      USER_COLUMN,
      {name: 'rule_id', type: 'string', isOptional: true, isIndexed: true},
      {name: 'title', type: 'string'},
      CATEGORY_COLUMN,
      {name: 'color', type: 'string'},
      // The day it belongs to, 'YYYY-MM-DD': for a rule's block, the day the rule names.
      {name: 'day', type: 'string'},
      // Epoch milliseconds.
      {name: 'start_at', type: 'number'},
      {name: 'end_at', type: 'number'},
      // The rule's block did not happen that day.
      {name: 'skipped', type: 'boolean'},
      ...TIMESTAMP_COLUMNS,
    ],
    unsafeSql: sql => sql + BLOCKS_USER_DAY_INDEX_SQL,
  },
  {
    name: 'habits',
    columns: [
      USER_COLUMN,
      {name: 'title', type: 'string'},
      // "Did you read today?" '' for none.
      {name: 'question', type: 'string'},
      {name: 'note', type: 'string'},
      // 'yesNo' | 'number'
      {name: 'kind', type: 'string'},
      // For a number: "pages", how many a day, and whether that is the least or the most.
      {name: 'unit', type: 'string'},
      {name: 'target', type: 'number'},
      {name: 'target_kind', type: 'string'},
      // How often: `times` in every `per_days` days (3 in 7).
      {name: 'times', type: 'number'},
      {name: 'per_days', type: 'number'},
      CATEGORY_COLUMN,
      {name: 'icon', type: 'string', isOptional: true},
      {name: 'color', type: 'string'},
      // Minutes after local midnight, on the weekdays in the bits (as block_rules.days). Null: no reminder.
      {name: 'reminder_minute', type: 'number', isOptional: true},
      {name: 'reminder_days', type: 'number'},
      // Which timed sessions tick it: 'none', 'title' (one called timer_title) or 'category' (one in its category),
      // once they add up to timer_minutes in the day.
      {name: 'timer_by', type: 'string'},
      {name: 'timer_title', type: 'string'},
      {name: 'timer_minutes', type: 'number'},
      // How long it takes, to look for a quiet time for it.
      {name: 'takes_minutes', type: 'number'},
      {name: 'archived_at', type: 'number', isOptional: true, isIndexed: true},
      {name: 'sort_order', type: 'number'},
      ...TIMESTAMP_COLUMNS,
    ],
  },
  {
    // One habit on one day; a habit has at most one a day (habitService).
    name: 'habit_entries',
    columns: [
      USER_COLUMN,
      {name: 'habit_id', type: 'string', isIndexed: true},
      {name: 'day', type: 'string'},
      // 'done' | 'missed' | 'skipped'
      {name: 'state', type: 'string'},
      // How many, for a number habit; 1 for a done yes/no habit.
      {name: 'value', type: 'number'},
      // Who said so: 'hand' | 'timer' | 'import'. A timer never overwrites what was said by hand.
      {name: 'source', type: 'string'},
      {name: 'note', type: 'string'},
      ...TIMESTAMP_COLUMNS,
    ],
    unsafeSql: sql => sql + HABIT_ENTRIES_USER_DAY_INDEX_SQL + HABIT_ENTRIES_HABIT_DAY_INDEX_SQL,
  },
  {
    // A budget for time: "Study at least 10 hours a week".
    name: 'time_goals',
    columns: [
      USER_COLUMN,
      // The task or timer it is about, by its title; '' when it is about a category.
      {name: 'title', type: 'string'},
      CATEGORY_COLUMN,
      // 'atLeast' | 'atMost'
      {name: 'kind', type: 'string'},
      // A week.
      {name: 'minutes', type: 'number'},
      ...TIMESTAMP_COLUMNS,
    ],
  },
  {
    // A change to make in a month: "Taxi, at most 8 times", "Sport, 6 hours more".
    name: 'month_goals',
    columns: [
      USER_COLUMN,
      {name: 'month', type: 'string', isIndexed: true},
      // What is measured: 'money' | 'count' | 'time' | 'habit' | 'words' (nothing: ticked off by hand).
      {name: 'kind', type: 'string'},
      // 'atLeast' | 'atMost'
      {name: 'direction', type: 'string'},
      // The title it follows ("Taxi"), or the words themselves.
      {name: 'title', type: 'string'},
      CATEGORY_COLUMN,
      {name: 'habit_id', type: 'string', isOptional: true, isIndexed: true},
      // Money, times, minutes or percent, by its kind; and the same figure for the month it was set from.
      {name: 'target', type: 'number'},
      {name: 'baseline', type: 'number'},
      {name: 'done_at', type: 'number', isOptional: true},
      {name: 'sort_order', type: 'number'},
      ...TIMESTAMP_COLUMNS,
    ],
  },
  {
    // The user's own words about a month; at most one a month (reviewService).
    name: 'month_reviews',
    columns: [
      USER_COLUMN,
      {name: 'month', type: 'string', isIndexed: true},
      {name: 'went_well', type: 'string'},
      {name: 'to_change', type: 'string'},
      {name: 'finished_at', type: 'number', isOptional: true},
      ...TIMESTAMP_COLUMNS,
    ],
  },
];

/** What a task gains, last, as the migration's addColumns appends them. */
export const TASK_PLAN_COLUMNS = [
  // When in its day, in minutes after midnight, and how long it should take. Null: not said.
  {name: 'start_minute', type: 'number', isOptional: true},
  {name: 'minutes', type: 'number', isOptional: true},
  // Every `repeat_every` 'day' | 'week' | 'month' | 'year'; for a week, on the days in the bits. Null: once.
  {name: 'repeat_every', type: 'number', isOptional: true},
  {name: 'repeat_unit', type: 'string', isOptional: true},
  {name: 'repeat_days', type: 'number', isOptional: true},
  // The task this is a step of.
  {name: 'parent_id', type: 'string', isOptional: true, isIndexed: true},
  // Minutes before it starts; for a task with no time, before 9:00 of its day. Null: no reminder.
  {name: 'remind_minutes', type: 'number', isOptional: true},
  {name: 'starred', type: 'boolean', isOptional: true},
] as const;
