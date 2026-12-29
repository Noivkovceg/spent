import {DIARY_ENTRIES_USER_DAY_INDEX_SQL} from './indexes';
import {TIMESTAMP_COLUMNS, type TableDefinition} from './v5Tables';

/** Schema v11 (Spent): the diary. Defined once, shared by the schema and the migration, as v8's tables. */
export const V11_TABLES: readonly TableDefinition[] = [
  {
    name: 'diary_entries',
    columns: [
      {name: 'user_id', type: 'string', isIndexed: true},
      {name: 'day', type: 'string'},
      {name: 'minute', type: 'number', isOptional: true},
      {name: 'title', type: 'string'},
      // Text, or a list with a line for each thing (domain/diary).
      {name: 'body', type: 'string'},
      {name: 'is_list', type: 'boolean'},
      {name: 'color', type: 'string'},
      {name: 'labels', type: 'string'},
      // The names of its pictures' files, which are beside the database (data/photos.ts).
      {name: 'photos', type: 'string'},
      {name: 'pinned', type: 'boolean'},
      {name: 'archived_at', type: 'number', isOptional: true},
      ...TIMESTAMP_COLUMNS,
    ],
    unsafeSql: sql => sql + DIARY_ENTRIES_USER_DAY_INDEX_SQL,
  },
];
