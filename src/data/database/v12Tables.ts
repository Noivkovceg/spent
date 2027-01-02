import {TIMESTAMP_COLUMNS, type TableDefinition} from './v5Tables';

/** Schema v12 (Spent): the names of a payment's pictures, packed as the diary's (domain/diary); null for none. */
export const RECEIPTS_COLUMN = {name: 'receipts', type: 'string', isOptional: true} as const;

/** Schema v12 (Spent): what the user said an app is for. Defined once, shared by the schema and the migration. */
export const V12_TABLES: readonly TableDefinition[] = [
  {
    // At most one row an app (appKindService); an app with none is of the kind Spent takes it for.
    name: 'app_kinds',
    columns: [
      {name: 'user_id', type: 'string', isIndexed: true},
      // Android's own name for it, as in screen_days.
      {name: 'app', type: 'string'},
      {name: 'kind', type: 'string'},
      ...TIMESTAMP_COLUMNS,
    ],
  },
];
