import {appSchema, tableSchema} from '@nozbe/watermelondb';
import {
  EXPENSES_ACCOUNT_DATE_INDEX_SQL,
  EXPENSES_TITLE_KEY_INDEX_SQL,
  EXPENSES_USER_DATE_INDEX_SQL,
  INCOMES_ACCOUNT_DATE_INDEX_SQL,
  REFUNDS_ACCOUNT_DATE_INDEX_SQL,
} from './indexes';
import {TIMESTAMP_COLUMNS, V5_TABLES, type TableDefinition} from './v5Tables';
import {
  ACCOUNT_KIND_COLUMN,
  DEBTS_ACCOUNT_COLUMN,
  DEBTS_FLOW_COLUMN,
  MONTH_START_DAY_COLUMN,
  RECURRING_ID_COLUMN,
  V6_TABLES,
} from './v6Tables';
import {EXPENSES_TIME_ENTRY_COLUMN, V7_TABLES} from './v7Tables';
import {TASK_PLAN_COLUMNS, V8_TABLES} from './v8Tables';
import {PAID_IN_COLUMNS} from './v9Tables';
import {V10_TABLES} from './v10Tables';
import {V11_TABLES} from './v11Tables';
import {RECEIPTS_COLUMN, V12_TABLES} from './v12Tables';

/**
 * What v6 adds to a v5 table for fresh installs, after the table's own v5 SQL, so a fresh
 * database ends exactly as an upgraded one (migrations.ts runs the same statements).
 */
const V6_INDEXES_ON_V5_TABLES: Record<string, string> = {
  refunds: REFUNDS_ACCOUNT_DATE_INDEX_SQL,
  incomes: INCOMES_ACCOUNT_DATE_INDEX_SQL,
};

/** v6 columns on v5 tables, then v9's, appended last, as the migrations' addColumns append them. */
const V6_COLUMNS_ON_V5_TABLES: Record<string, ReadonlyArray<TableDefinition['columns'][number]>> = {
  incomes: [RECURRING_ID_COLUMN, ...PAID_IN_COLUMNS],
  accounts: [ACCOUNT_KIND_COLUMN],
};

const withV6Indexes = (table: TableDefinition): TableDefinition => {
  const extra = V6_INDEXES_ON_V5_TABLES[table.name] ?? '';
  const own = table.unsafeSql;
  const columns = [...table.columns, ...(V6_COLUMNS_ON_V5_TABLES[table.name] ?? [])];
  return own && extra ? {...table, columns, unsafeSql: sql => own(sql) + extra} : {...table, columns};
};

/**
 * Two books on one database (references/blueprint/ZERO_SYSTEM_DESIGN.md):
 * flows (expenses, refunds, incomes) feed spent / received / kept; positions
 * (accounts, debts) feed net worth from 3.0. One table per fact: a row's
 * table says what it is, so no query can count the wrong kind of money.
 */
export const schema = appSchema({
  version: 12,
  tables: [
    tableSchema({
      name: 'users',
      columns: [
        {name: 'username', type: 'string'},
        {name: 'email', type: 'string'},
        ...TIMESTAMP_COLUMNS,
        // v6 (P11), last, as the migration's addColumns appends it.
        MONTH_START_DAY_COLUMN,
      ],
    }),
    tableSchema({
      name: 'categories',
      columns: [
        {name: 'name', type: 'string'},
        {name: 'category_status', type: 'boolean', isIndexed: true},
        {name: 'user_id', type: 'string', isIndexed: true},
        {name: 'icon', type: 'string', isOptional: true},
        {name: 'color', type: 'string'},
        // v5: 'expense' | 'income'; lists order by sort_order.
        {name: 'kind', type: 'string', isIndexed: true},
        {name: 'sort_order', type: 'number'},
        ...TIMESTAMP_COLUMNS,
      ],
    }),
    tableSchema({
      name: 'expenses',
      columns: [
        {name: 'title', type: 'string'},
        {name: 'amount', type: 'number'},
        {name: 'description', type: 'string', isOptional: true},
        {name: 'category_id', type: 'string', isIndexed: true},
        {name: 'user_id', type: 'string', isIndexed: true},
        {name: 'date', type: 'string', isIndexed: true},
        // v5: every expense is paid from an account (the hidden default in 2.8).
        {name: 'account_id', type: 'string', isIndexed: true},
        ...TIMESTAMP_COLUMNS,
        // v6 (P9), last: an upgraded table gets it appended (addColumns), so a fresh one must match.
        RECURRING_ID_COLUMN,
        // v7, v9 and v12, after it for the same reason.
        EXPENSES_TIME_ENTRY_COLUMN,
        ...PAID_IN_COLUMNS,
        RECEIPTS_COLUMN,
      ],
      // v4: the composite index the month/day range queries need (see indexes.ts); v6: by account.
      unsafeSql: sql =>
        sql + EXPENSES_USER_DATE_INDEX_SQL + EXPENSES_TITLE_KEY_INDEX_SQL + EXPENSES_ACCOUNT_DATE_INDEX_SQL,
    }),
    tableSchema({
      name: 'currencies',
      columns: [
        {name: 'code', type: 'string'},
        {name: 'symbol', type: 'string'},
        {name: 'name', type: 'string'},
        {name: 'user_id', type: 'string', isIndexed: true},
        ...TIMESTAMP_COLUMNS,
      ],
    }),
    tableSchema({
      name: 'debtors',
      columns: [
        {name: 'title', type: 'string'},
        {name: 'type', type: 'string'},
        {name: 'debtor_status', type: 'boolean', isIndexed: true},
        {name: 'user_id', type: 'string', isIndexed: true},
        {name: 'icon', type: 'string', isOptional: true},
        {name: 'color', type: 'string'},
        ...TIMESTAMP_COLUMNS,
      ],
    }),
    tableSchema({
      name: 'debts',
      columns: [
        {name: 'description', type: 'string'},
        {name: 'amount', type: 'number'},
        {name: 'debtor_id', type: 'string', isIndexed: true},
        {name: 'user_id', type: 'string', isIndexed: true},
        {name: 'date', type: 'string', isIndexed: true},
        {name: 'type', type: 'string'},
        ...TIMESTAMP_COLUMNS,
        // v6, last: an upgraded table gets it appended (addColumns), so a fresh one must match.
        DEBTS_ACCOUNT_COLUMN,
        // v6 (D-M): a let-go settlement's expense or money in, after account_id as the migration appends it.
        DEBTS_FLOW_COLUMN,
      ],
    }),
    tableSchema({
      name: 'budgets',
      columns: [
        {name: 'user_id', type: 'string', isIndexed: true},
        {name: 'category_id', type: 'string', isOptional: true, isIndexed: true},
        {name: 'amount', type: 'number'},
        {name: 'month', type: 'string', isIndexed: true},
        {name: 'budget_type', type: 'string'},
        ...TIMESTAMP_COLUMNS,
      ],
    }),
    // v5 tables, defined once and shared with the migration (v5Tables.ts); v6 indexes them by account.
    ...V5_TABLES.map(table => tableSchema(withV6Indexes(table))),
    // v6 tables (3.0), likewise shared (v6Tables.ts).
    ...V6_TABLES.map(table => tableSchema(table)),
    // v7 tables (Spent, stage 1): tasks and time (v7Tables.ts); v8 lets a task be planned.
    ...V7_TABLES.map(table =>
      tableSchema(table.name === 'tasks' ? {...table, columns: [...table.columns, ...TASK_PLAN_COLUMNS]} : table),
    ),
    // v8 tables (Spent, stages 2 to 4): blocks, habits, goals and reviews (v8Tables.ts).
    ...V8_TABLES.map(table => tableSchema(table)),
    // v10 (Spent): screen time (v10Tables.ts).
    ...V10_TABLES.map(table => tableSchema(table)),
    // v11 (Spent): the diary (v11Tables.ts).
    ...V11_TABLES.map(table => tableSchema(table)),
    // v12 (Spent): what an app is for (v12Tables.ts).
    ...V12_TABLES.map(table => tableSchema(table)),
  ],
});
