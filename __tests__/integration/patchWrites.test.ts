/**
 * Writes are patches (3.0 law L6, handbook/blueprint/ZERO_3.0_ENTITLEMENT.md).
 * An edit changes the fields it was given and nothing else on the row. From
 * 3.0 a free screen edits rows that carry fields it does not show (the
 * account, later tags and the recurring rule); a service that rebuilt the row
 * from the form would wipe them, silently, and nobody would know until the
 * user paid again.
 *
 * Every column of every table is compared before and after, from the schema,
 * so a column added later is covered the day it is added: it must be filled
 * by the seed below and must survive every edit that does not name it. Every
 * exported `update…` service must be listed here, and every table must have
 * at least one writer listed.
 */
import {readdirSync, readFileSync, statSync} from 'node:fs';
import type {Category} from '../../src/data/database/models/Category';
import {database} from '../../src/data/database/database';
import {schema} from '../../src/data/database/schema';
import {defaultAccountId} from '../../src/data/database/defaultAccount';
import {defaultIncomeCategoryId} from '../../src/data/database/defaultIncomeCategory';
import {createUser, setMonthStartDay, updateUserById} from '../../src/data/services/userService';
import {createCurrency, updateCurrencyById} from '../../src/data/services/currencyService';
import {
  createCategory,
  ensureIncomeCategory,
  reorderCategories,
  softDeleteCategoryById,
  unarchiveCategory,
  updateCategoryById,
} from '../../src/data/services/categoryService';
import {getAppKinds, setAppKind} from '../../src/data/services/appKindService';
import {createExpense, updateExpenseById} from '../../src/data/services/expenseService';
import {createIncome, updateIncome} from '../../src/data/services/incomeService';
import {createRefund, updateRefund} from '../../src/data/services/refundService';
import {createDebtor, updateDebtorById} from '../../src/data/services/debtorService';
import {createDebt, updateDebtById} from '../../src/data/services/debtService';
import {upsertBudget} from '../../src/data/services/budgetService';
import {createTransfer, updateTransfer} from '../../src/data/services/transferService';
import {createRule, setRulePaused, updateRule} from '../../src/data/services/recurringService';
import {createCheckpoint, updateCheckpoint} from '../../src/data/services/checkpointService';
import {
  createAccount,
  setAccountArchived,
  setDefaultAccount,
  updateAccount,
} from '../../src/data/services/accountService';
import {renameHeading} from '../../src/data/services/headingService';
import {createDiaryEntry, setDiaryArchived, updateDiaryEntry} from '../../src/data/services/diaryService';
import {saveScreenDays} from '../../src/data/services/screenTimeService';
import type {ScreenDay} from '../../src/domain/screenTime';
import {createTask, setTaskDone, updateTask} from '../../src/data/services/taskService';
import {createTimeEntry, updateTimeEntry} from '../../src/data/services/timeService';
import {createBlock, createBlockRule, updateBlock, updateBlockRule} from '../../src/data/services/blockService';
import {
  createHabit,
  getEntriesOfHabit,
  setHabitArchived,
  setHabitEntry,
  updateHabit,
} from '../../src/data/services/habitService';
import {
  createMonthGoal,
  createTimeGoal,
  setMonthGoalDone,
  updateMonthGoal,
  updateMonthReview,
  updateTimeGoal,
} from '../../src/data/services/goalService';
import {photoName} from '../harness/diaryEntry';
import {fromRoot} from '../harness/paths';
import {seedCategory} from '../harness/seedCategory';

type Raw = Record<string, unknown>;

/** Maintained by WatermelonDB on every update; every other column must be accounted for. */
const UPDATED_AT = 'updated_at';

const columnsOf = (table: string): string[] => {
  const columns = schema.tables[table]?.columnArray;
  if (!columns) {
    throw new Error(`no such table: ${table}`);
  }
  return ['id', ...columns.map(column => column.name)];
};

const rawOf = async (table: string, id: string): Promise<Raw> => {
  const record = await database.get(table).find(id);
  // A copy of the stored row; `_raw` is the record's own plain object of column values.
  return {...(record._raw as unknown as Raw)};
};

/** The columns whose stored value differs, apart from updated_at. */
const changedColumns = (table: string, before: Raw, after: Raw): string[] =>
  columnsOf(table)
    .filter(column => column !== UPDATED_AT && !Object.is(before[column], after[column]))
    .sort();

interface Seeded {
  /** The row the writer edits. */
  id: string;
  /** One call per thing the writer can change, with the columns that call may touch. */
  patches: Record<string, {apply: () => Promise<void>; columns: string[]}>;
  /** The same call with nothing to change, where the writer has one. */
  empty?: () => Promise<void>;
}

interface Writer {
  /** The exported service function. */
  fn: string;
  table: string;
  /** Columns the service legitimately leaves empty on the seeded row. */
  mayBeEmpty?: string[];
  seed: () => Promise<Seeded>;
}

/** What a seeded entry was made in, and another: every one of the three columns differs. */
const DOLLARS = {currency: 'USD', amount: 20, rate: 12.5};
const EUROS = {currency: 'EUR', amount: 10, rate: 25};
const PAID_IN = ['paid_currency', 'paid_amount', 'paid_rate'];
const LEFT_AS_IT_IS = [undefined, undefined, undefined, undefined, undefined, undefined, undefined] as const;
const WHEN = '2026-11-05T10:00:00';
const LATER = '2026-11-06T11:30:00';
/** A moment of 5 November, as time entries store it. */
const AT = (clock: string): number => new Date(`2026-11-05T${clock}:00`).getTime();

const seedUser = async (): Promise<{userId: string; currencyId: string; food: string; travel: string}> => {
  const userId = await createUser('Asha', 'asha@example.com');
  const currencyId = await createCurrency('INR', '₹', 'Indian Rupee', userId);
  const food = await createCategory('Food', userId, 'pizza', '#111111', 'expense');
  const travel = await createCategory('Travel', userId, 'car', '#222222', 'expense');
  return {userId, currencyId, food, travel};
};

/** An account of the user's own beside the default, as Pro makes one (P8): every column filled. */
const seedAccount = (userId: string, name: string): Promise<string> =>
  createAccount(userId, {
    name,
    type: 'bank',
    openingBalance: 100,
    openingDate: '2026-01-01',
    icon: 'landmark',
    color: '#224466',
    kind: 'Salary',
  });

/** A rule of the user's (P9), so a seeded row can carry a real recurring_id that an edit must keep. */
const seedRule = (userId: string, categoryId: string, accountId: string): Promise<string> =>
  createRule(
    userId,
    {
      target: 'expense',
      title: 'Gym',
      categoryId,
      accountId,
      toAccountId: null,
      amount: 999,
      cadence: 'monthly',
      interval: 1,
      startDate: '2026-11-02',
      endDate: '2027-11-02',
      remindDaysBefore: 2,
    },
    '2026-11-02',
  );

/** Marks a row as made by a rule, as the materialiser writes it (every column then filled). */
const linkToRule = async (table: string, id: string, ruleId: string): Promise<void> => {
  await database.write(async () => {
    const record = await database.get(table).find(id);
    await record.update(r => {
      (r._raw as unknown as {recurring_id: string}).recurring_id = ruleId;
    });
  });
};

/** A task with every column filled: a step of another, planned to the minute, repeating. */
const seedTask = async (userId: string, categoryId: string): Promise<string> =>
  createTask(userId, {
    title: 'Tax papers',
    note: 'the blue folder',
    categoryId,
    plannedDay: '2026-11-05',
    startMinute: 600,
    minutes: 45,
    repeatEvery: 1,
    repeatUnit: 'week',
    repeatDays: 16,
    parentId: await createTask(userId, {title: 'Paperwork'}),
    remindMinutes: 10,
    starred: true,
  });

/** A habit with every column filled. */
const seedHabit = async (userId: string, categoryId: string): Promise<string> => {
  const id = await createHabit(userId, {
    title: 'Read',
    question: 'Did you read today?',
    note: 'before sleep',
    kind: 'number',
    unit: 'pages',
    target: 20,
    targetKind: 'atLeast',
    times: 3,
    perDays: 7,
    categoryId,
    icon: 'book-open',
    color: '#557733',
    reminderMinute: 1260,
    reminderDays: 62,
    timerBy: 'title',
    timerTitle: 'Reading',
    timerMinutes: 20,
    takesMinutes: 30,
  });
  await setHabitArchived(id, true, AT('19:00'));
  return id;
};

/** An entry with something in every column. */
const fullDiaryEntry = async (userId: string): Promise<string> => {
  const id = await createDiaryEntry(userId, {
    day: '2026-11-05',
    minute: 540,
    title: 'Morning',
    body: 'Rain.',
    color: 'teal',
    labels: ['Sky'],
    photos: [{name: photoName(1), width: 4, height: 3}],
  });
  await setDiaryArchived(id, 1_800_000_000_000);
  return id;
};

const WRITERS: Writer[] = [
  {
    fn: 'updateUserById',
    table: 'users',
    seed: async () => {
      const {userId} = await seedUser();
      // P11: a chosen month start day, so an edit that wiped it would show.
      await setMonthStartDay(userId, 7);
      return {
        id: userId,
        empty: () => updateUserById(userId, {}),
        patches: {
          username: {apply: () => updateUserById(userId, {username: 'Bela'}), columns: ['username']},
          email: {apply: () => updateUserById(userId, {email: 'bela@example.com'}), columns: ['email']},
        },
      };
    },
  },
  {
    fn: 'setMonthStartDay',
    table: 'users',
    seed: async () => {
      const {userId} = await seedUser();
      await setMonthStartDay(userId, 7);
      return {
        id: userId,
        // The same day again: nothing changes.
        empty: () => setMonthStartDay(userId, 7),
        patches: {
          monthStartDay: {apply: () => setMonthStartDay(userId, 15), columns: ['month_start_day']},
        },
      };
    },
  },
  {
    fn: 'updateCurrencyById',
    table: 'currencies',
    seed: async () => {
      const {currencyId} = await seedUser();
      return {
        id: currencyId,
        empty: () => updateCurrencyById(currencyId, {}),
        patches: {
          code: {apply: () => updateCurrencyById(currencyId, {code: 'PHP'}), columns: ['code']},
          symbol: {apply: () => updateCurrencyById(currencyId, {symbol: '₱'}), columns: ['symbol']},
          name: {apply: () => updateCurrencyById(currencyId, {name: 'Philippine Peso'}), columns: ['name']},
        },
      };
    },
  },
  {
    // The currency edit also relabels the user's accounts: their `currency`, and only that.
    fn: 'updateCurrencyById',
    table: 'accounts',
    // The default account opens on no particular day.
    // The default account, as the app makes it: no opening date, and no kind of the user's own.
    mayBeEmpty: ['opening_date', 'kind'],
    seed: async () => {
      const {userId, currencyId} = await seedUser();
      return {
        id: defaultAccountId(userId),
        empty: () => updateCurrencyById(currencyId, {}),
        patches: {
          code: {apply: () => updateCurrencyById(currencyId, {code: 'PHP'}), columns: ['currency']},
          symbol: {apply: () => updateCurrencyById(currencyId, {symbol: '₱'}), columns: []},
        },
      };
    },
  },
  {
    fn: 'updateCategoryById',
    table: 'categories',
    seed: async () => {
      const {food} = await seedUser();
      return {
        id: food,
        empty: () => updateCategoryById(food),
        patches: {
          name: {apply: () => updateCategoryById(food, 'Groceries'), columns: ['name']},
          icon: {apply: () => updateCategoryById(food, undefined, 'apple'), columns: ['icon']},
          color: {apply: () => updateCategoryById(food, undefined, undefined, '#999999'), columns: ['color']},
        },
      };
    },
  },
  {
    fn: 'softDeleteCategoryById',
    table: 'categories',
    seed: async () => {
      const {food} = await seedUser();
      return {
        id: food,
        patches: {archive: {apply: () => softDeleteCategoryById(food), columns: ['category_status']}},
      };
    },
  },
  {
    // M14b: an archived category brought back.
    fn: 'unarchiveCategory',
    table: 'categories',
    seed: async () => {
      const {food} = await seedUser();
      await softDeleteCategoryById(food);
      return {
        id: food,
        patches: {bringBack: {apply: () => unarchiveCategory(food), columns: ['category_status']}},
      };
    },
  },
  {
    fn: 'reorderCategories',
    table: 'categories',
    seed: async () => {
      const {userId, food, travel} = await seedUser();
      return {
        id: food,
        patches: {
          order: {apply: () => reorderCategories(userId, 'expense', [travel, food]), columns: ['sort_order']},
        },
      };
    },
  },
  {
    // The repair that makes money in possible again when every income category is archived.
    fn: 'ensureIncomeCategory',
    table: 'categories',
    seed: async () => {
      const {userId} = await seedUser();
      const id = defaultIncomeCategoryId(userId);
      await database.write(async () => {
        const category = await database.get<Category>('categories').find(id);
        await category.update(c => {
          c.categoryStatus = false;
        });
      });
      return {
        id,
        patches: {
          reactivate: {
            apply: async () => {
              expect(await ensureIncomeCategory(userId)).toBe(true);
            },
            columns: ['category_status'],
          },
        },
      };
    },
  },
  {
    fn: 'updateExpenseById',
    table: 'expenses',
    seed: async () => {
      const {userId, food, travel} = await seedUser();
      const savings = await seedAccount(userId, 'Savings');
      const timeEntryId = await createTimeEntry(userId, {title: 'Out', startAt: AT('09:30'), endAt: AT('11:00')});
      const otherEntryId = await createTimeEntry(userId, {title: 'Work', startAt: AT('12:00'), endAt: AT('13:00')});
      const id = await createExpense(userId, 'Lunch', 250, 'with Ravi', food, WHEN, {
        timeEntryId,
        paidIn: DOLLARS,
        receipts: [{name: photoName(1), width: 4, height: 3}],
      });
      await linkToRule('expenses', id, await seedRule(userId, food, savings));
      return {
        id,
        empty: () => updateExpenseById(id),
        patches: {
          category: {apply: () => updateExpenseById(id, travel), columns: ['category_id']},
          title: {apply: () => updateExpenseById(id, undefined, 'Dinner'), columns: ['title']},
          // A new amount with no word on its currency is the user's own: the dollars go with the old one.
          amount: {apply: () => updateExpenseById(id, undefined, undefined, 300), columns: ['amount', ...PAID_IN]},
          description: {
            apply: () => updateExpenseById(id, undefined, undefined, undefined, 'alone'),
            columns: ['description'],
          },
          date: {
            apply: () => updateExpenseById(id, undefined, undefined, undefined, undefined, LATER),
            columns: ['date'],
          },
          account: {
            apply: () => updateExpenseById(id, undefined, undefined, undefined, undefined, undefined, savings),
            columns: ['account_id'],
          },
          time: {
            apply: () =>
              updateExpenseById(id, undefined, undefined, undefined, undefined, undefined, undefined, otherEntryId),
            columns: ['time_entry_id'],
          },
          paidIn: {
            // Every argument but the last is left as it is.
            apply: () => updateExpenseById(id, ...LEFT_AS_IT_IS, EUROS),
            columns: PAID_IN,
          },
          receipts: {
            apply: () => updateExpenseById(id, ...LEFT_AS_IT_IS, undefined, []),
            columns: ['receipts'],
          },
        },
      };
    },
  },
  {
    fn: 'updateIncome',
    table: 'incomes',
    seed: async () => {
      const {userId, food} = await seedUser();
      const salary = defaultIncomeCategoryId(userId);
      // A second income category, as a restored Pro backup brings.
      await seedCategory(database, 'bonus', {userId, kind: 'income', name: 'Bonus'});
      const bonus = 'bonus';
      const savings = await seedAccount(userId, 'Savings');
      const id = await createIncome(userId, {
        categoryId: salary,
        amount: 40_000,
        date: '2026-11-01',
        note: 'November',
        paidIn: DOLLARS,
      });
      await linkToRule('incomes', id, await seedRule(userId, food, savings));
      return {
        id,
        empty: () => updateIncome(id, {}),
        patches: {
          category: {apply: () => updateIncome(id, {categoryId: bonus}), columns: ['category_id']},
          amount: {apply: () => updateIncome(id, {amount: 41_000}), columns: ['amount', ...PAID_IN]},
          paidIn: {apply: () => updateIncome(id, {paidIn: EUROS}), columns: PAID_IN},
          date: {apply: () => updateIncome(id, {date: '2026-11-02'}), columns: ['date']},
          note: {apply: () => updateIncome(id, {note: 'late'}), columns: ['note']},
          account: {apply: () => updateIncome(id, {accountId: savings}), columns: ['account_id']},
        },
      };
    },
  },
  {
    fn: 'updateRefund',
    table: 'refunds',
    seed: async () => {
      const {userId, food} = await seedUser();
      const savings = await seedAccount(userId, 'Savings');
      const expenseId = await createExpense(userId, 'Shoes', 2000, 'online', food, WHEN);
      const id = await createRefund(expenseId, {amount: 500, date: LATER, note: 'wrong size'});
      return {
        id,
        empty: () => updateRefund(id, {}),
        patches: {
          amount: {apply: () => updateRefund(id, {amount: 600}), columns: ['amount']},
          date: {apply: () => updateRefund(id, {date: '2026-11-07T09:00:00'}), columns: ['date']},
          note: {apply: () => updateRefund(id, {note: 'returned'}), columns: ['note']},
          account: {apply: () => updateRefund(id, {accountId: savings}), columns: ['account_id']},
        },
      };
    },
  },
  {
    fn: 'updateDebtorById',
    table: 'debtors',
    seed: async () => {
      const {userId} = await seedUser();
      const id = await createDebtor('Rohit', userId, 'user', 'Person', '#555555');
      return {
        id,
        empty: () => updateDebtorById(id),
        patches: {
          title: {apply: () => updateDebtorById(id, 'Yuva'), columns: ['title']},
          type: {apply: () => updateDebtorById(id, undefined, 'Other Accounts'), columns: ['type']},
          icon: {apply: () => updateDebtorById(id, undefined, undefined, 'landmark'), columns: ['icon']},
          color: {
            apply: () => updateDebtorById(id, undefined, undefined, undefined, '#666666'),
            columns: ['color'],
          },
        },
      };
    },
  },
  {
    fn: 'updateDebtById',
    table: 'debts',
    seed: async () => {
      const {userId, food} = await seedUser();
      const debtorId = await createDebtor('Rohit', userId, 'user', 'Person', '#555555');
      // v6: through an account, so an edit that does not name it must leave it.
      const accountId = await seedAccount(userId, 'Savings');
      const card = await seedAccount(userId, 'Card');
      const id = await createDebt(userId, 1800, 'Movie tickets', debtorId, WHEN, 'Lend', {accountId});
      // D-M: a let-go settlement's link filled, as settlePerson writes it, so an edit must keep it.
      const flowId = await createExpense(userId, 'Rohit', 1800, '', food, WHEN, {accountId});
      await database.write(async () => {
        const record = await database.get('debts').find(id);
        await record.update(r => {
          // A debts row: flow_id is one of its columns (schema v6), which no model setter fills outside settlePerson.
          (r._raw as unknown as {flow_id: string}).flow_id = flowId;
        });
      });
      return {
        id,
        empty: () => updateDebtById(id),
        patches: {
          amount: {apply: () => updateDebtById(id, 1900), columns: ['amount']},
          description: {apply: () => updateDebtById(id, undefined, 'Concert'), columns: ['description']},
          date: {apply: () => updateDebtById(id, undefined, undefined, LATER), columns: ['date']},
          type: {apply: () => updateDebtById(id, undefined, undefined, undefined, 'Borrow'), columns: ['type']},
          account: {
            apply: () => updateDebtById(id, undefined, undefined, undefined, undefined, card),
            columns: ['account_id'],
          },
          noAccount: {
            apply: () => updateDebtById(id, undefined, undefined, undefined, undefined, null),
            columns: ['account_id'],
          },
        },
      };
    },
  },
  {
    fn: 'updateTransfer',
    table: 'transfers',
    seed: async () => {
      const {userId, food} = await seedUser();
      const savings = await seedAccount(userId, 'Savings');
      const card = await seedAccount(userId, 'Card');
      const cash = defaultAccountId(userId);
      const id = await createTransfer(userId, {
        fromAccountId: cash,
        toAccountId: savings,
        amount: 750,
        date: '2026-11-06',
        note: 'to savings',
      });
      await linkToRule('transfers', id, await seedRule(userId, food, savings));
      return {
        id,
        empty: () => updateTransfer(id, {}),
        patches: {
          from: {apply: () => updateTransfer(id, {fromAccountId: card}), columns: ['from_account_id']},
          to: {apply: () => updateTransfer(id, {toAccountId: card}), columns: ['to_account_id']},
          amount: {apply: () => updateTransfer(id, {amount: 800}), columns: ['amount']},
          date: {apply: () => updateTransfer(id, {date: '2026-11-07'}), columns: ['date']},
          note: {apply: () => updateTransfer(id, {note: 'rent'}), columns: ['note']},
        },
      };
    },
  },
  {
    // REC-1: an edit of "the recurring entry" opened from an entry the rule made reaches that entry.
    fn: 'updateRule',
    table: 'expenses',
    // No timer runs when a rule adds its entry, a rule knows only the user's own currency, and has no receipt.
    mayBeEmpty: ['time_entry_id', ...PAID_IN, 'receipts'],
    seed: async () => {
      const {userId, food, travel} = await seedUser();
      const savings = await seedAccount(userId, 'Savings');
      const id = await createExpense(userId, 'Gym', 999, 'with Ravi', food, WHEN);
      const ruleId = await seedRule(userId, food, savings);
      await linkToRule('expenses', id, ruleId);
      const today = '2026-11-05';
      const follow = (patch: Parameters<typeof updateRule>[1]) => updateRule(ruleId, patch, today, {fromEntryId: id});
      return {
        id,
        empty: () => follow({}),
        patches: {
          title: {apply: () => follow({title: 'Gym plus'}), columns: ['title']},
          category: {apply: () => follow({categoryId: travel}), columns: ['category_id']},
          // The seeded entry is on the default account; the rule's own account moves it.
          account: {apply: () => follow({accountId: savings}), columns: ['account_id']},
          amount: {apply: () => follow({amount: 1200}), columns: ['amount']},
          // The rule's own schedule, end and reminder are not the entry's.
          schedule: {apply: () => follow({interval: 2, endDate: '2027-12-02', remindDaysBefore: 3}), columns: []},
        },
      };
    },
  },
  {
    // REC-1, a repeating move: the entry it was opened from follows the rule edit.
    fn: 'updateRule',
    table: 'transfers',
    seed: async () => {
      const {userId} = await seedUser();
      const savings = await seedAccount(userId, 'Savings');
      const card = await seedAccount(userId, 'Card');
      const cash = defaultAccountId(userId);
      const id = await createTransfer(userId, {
        fromAccountId: cash,
        toAccountId: savings,
        amount: 750,
        date: '2026-11-06',
        note: 'to savings',
      });
      const ruleId = await createRule(
        userId,
        {
          target: 'transfer',
          title: 'to savings',
          categoryId: '',
          accountId: cash,
          toAccountId: savings,
          amount: 750,
          cadence: 'monthly',
          interval: 1,
          startDate: '2026-11-06',
          endDate: null,
          remindDaysBefore: null,
        },
        '2026-11-06',
      );
      await linkToRule('transfers', id, ruleId);
      const today = '2026-11-06';
      const follow = (patch: Parameters<typeof updateRule>[1]) => updateRule(ruleId, patch, today, {fromEntryId: id});
      return {
        id,
        empty: () => follow({}),
        patches: {
          from: {apply: () => follow({accountId: card}), columns: ['from_account_id']},
          to: {apply: () => follow({toAccountId: card}), columns: ['to_account_id']},
          amount: {apply: () => follow({amount: 800}), columns: ['amount']},
          note: {apply: () => follow({title: 'rent'}), columns: ['note']},
        },
      };
    },
  },
  {
    fn: 'updateCheckpoint',
    table: 'checkpoints',
    seed: async () => {
      const {userId} = await seedUser();
      const savings = await seedAccount(userId, 'Savings');
      const card = await seedAccount(userId, 'Card');
      const id = await createCheckpoint(userId, {
        accountId: savings,
        balance: 1200,
        date: '2026-11-08',
        gap: -30.5,
        kind: 'adjustment',
        note: 'statement',
      });
      return {
        id,
        empty: () => updateCheckpoint(id, {}),
        patches: {
          account: {apply: () => updateCheckpoint(id, {accountId: card}), columns: ['account_id']},
          balance: {apply: () => updateCheckpoint(id, {balance: -50}), columns: ['balance']},
          date: {apply: () => updateCheckpoint(id, {date: '2026-11-09'}), columns: ['date']},
          gap: {apply: () => updateCheckpoint(id, {gap: 12}), columns: ['gap']},
          kind: {apply: () => updateCheckpoint(id, {kind: 'revaluation'}), columns: ['kind']},
          note: {apply: () => updateCheckpoint(id, {note: 'broker'}), columns: ['note']},
        },
      };
    },
  },
  {
    fn: 'updateAccount',
    table: 'accounts',
    seed: async () => {
      const {userId} = await seedUser();
      const id = await seedAccount(userId, 'Savings');
      return {
        id,
        empty: () => updateAccount(id, {}),
        patches: {
          name: {apply: () => updateAccount(id, {name: 'Salary account'}), columns: ['name']},
          type: {apply: () => updateAccount(id, {type: 'wallet'}), columns: ['type']},
          opening: {apply: () => updateAccount(id, {openingBalance: -20}), columns: ['opening_balance']},
          openingDate: {apply: () => updateAccount(id, {openingDate: '2026-02-01'}), columns: ['opening_date']},
          icon: {apply: () => updateAccount(id, {icon: 'piggy-bank'}), columns: ['icon']},
          color: {apply: () => updateAccount(id, {color: '#777777'}), columns: ['color']},
          kind: {apply: () => updateAccount(id, {kind: 'Joint'}), columns: ['kind']},
        },
      };
    },
  },
  {
    fn: 'renameHeading (an account)',
    table: 'accounts',
    seed: async () => {
      const {userId} = await seedUser();
      const id = await seedAccount(userId, 'Savings');
      const rows = {accountIds: [id], debtorIds: []};
      return {
        id,
        // The word it already has: nothing to write.
        empty: () => renameHeading(userId, rows, 'Salary'),
        patches: {rename: {apply: () => renameHeading(userId, rows, 'Joint'), columns: ['kind']}},
      };
    },
  },
  {
    fn: 'renameHeading (a person)',
    table: 'debtors',
    seed: async () => {
      const {userId} = await seedUser();
      const id = await createDebtor('Rohit', userId, 'user', 'Friends', '#555555');
      const rows = {accountIds: [], debtorIds: [id]};
      return {
        id,
        empty: () => renameHeading(userId, rows, 'Friends'),
        patches: {rename: {apply: () => renameHeading(userId, rows, 'Family'), columns: ['type']}},
      };
    },
  },
  {
    fn: 'setAccountArchived',
    table: 'accounts',
    seed: async () => {
      const {userId} = await seedUser();
      const id = await seedAccount(userId, 'Savings');
      return {
        id,
        patches: {archive: {apply: () => setAccountArchived(id, true), columns: ['account_status']}},
      };
    },
  },
  {
    fn: 'setDefaultAccount',
    table: 'accounts',
    seed: async () => {
      const {userId} = await seedUser();
      const id = await seedAccount(userId, 'Savings');
      return {
        id,
        empty: () => setDefaultAccount(defaultAccountId(userId)),
        patches: {makeDefault: {apply: () => setDefaultAccount(id), columns: ['is_default']}},
      };
    },
  },
  {
    fn: 'updateRule',
    table: 'recurring_rules',
    seed: async () => {
      const {userId} = await seedUser();
      const savings = await seedAccount(userId, 'Savings');
      const card = await seedAccount(userId, 'Card');
      // A transfer rule fills to_account_id; its category is '' (empty by design).
      const id = await createRule(
        userId,
        {
          target: 'transfer',
          title: 'SIP',
          categoryId: '',
          accountId: savings,
          toAccountId: card,
          amount: 500,
          cadence: 'monthly',
          interval: 1,
          startDate: '2026-11-02',
          endDate: '2027-11-02',
          remindDaysBefore: 1,
        },
        '2026-11-02',
      );
      const today = '2026-11-02';
      return {
        id,
        empty: () => updateRule(id, {}, today),
        patches: {
          title: {apply: () => updateRule(id, {title: 'Index SIP'}, today), columns: ['title']},
          amount: {apply: () => updateRule(id, {amount: 600}, today), columns: ['amount']},
          to: {apply: () => updateRule(id, {toAccountId: defaultAccountId(userId)}, today), columns: ['to_account_id']},
          end: {apply: () => updateRule(id, {endDate: '2027-12-02'}, today), columns: ['end_date']},
          remind: {apply: () => updateRule(id, {remindDaysBefore: 3}, today), columns: ['remind_days_before']},
          // A new schedule starts again from today: where it is next moves with it.
          interval: {
            apply: () => updateRule(id, {interval: 2}, today),
            columns: ['interval'],
          },
        },
      };
    },
    mayBeEmpty: ['category_id'],
  },
  {
    fn: 'setRulePaused',
    table: 'recurring_rules',
    mayBeEmpty: ['category_id'],
    seed: async () => {
      const {userId} = await seedUser();
      const savings = await seedAccount(userId, 'Savings');
      const card = await seedAccount(userId, 'Card');
      const id = await createRule(
        userId,
        {
          target: 'transfer',
          title: 'SIP',
          categoryId: '',
          accountId: savings,
          toAccountId: card,
          amount: 500,
          cadence: 'monthly',
          interval: 1,
          startDate: '2026-11-02',
          endDate: '2027-11-02',
          remindDaysBefore: 1,
        },
        '2026-11-02',
      );
      return {id, patches: {pause: {apply: () => setRulePaused(id, true), columns: ['rule_status']}}};
    },
  },
  {
    fn: 'upsertBudget',
    table: 'budgets',
    seed: async () => {
      const {userId, food} = await seedUser();
      const scope = {budgetType: 'category', categoryId: food} as const;
      const month = {kind: 'month', yearMonth: '2026-11'} as const;
      const id = await upsertBudget(userId, 5000, month, scope);
      return {
        id,
        patches: {
          amount: {
            apply: async () => {
              // The same month and scope: the existing row is edited, not a second one made.
              expect(await upsertBudget(userId, 6000, month, scope)).toBe(id);
            },
            columns: ['amount'],
          },
        },
      };
    },
  },
  {
    fn: 'updateTask',
    table: 'tasks',
    seed: async () => {
      const {userId, food, travel} = await seedUser();
      const id = await seedTask(userId, food);
      await setTaskDone(id, true, AT('11:00'));
      return {
        id,
        empty: () => updateTask(id, {}),
        patches: {
          title: {apply: () => updateTask(id, {title: 'Tax return'}), columns: ['title']},
          note: {apply: () => updateTask(id, {note: ''}), columns: ['note']},
          category: {apply: () => updateTask(id, {categoryId: travel}), columns: ['category_id']},
          day: {apply: () => updateTask(id, {plannedDay: null}), columns: ['planned_day']},
          time: {
            apply: () => updateTask(id, {startMinute: 660, minutes: 30}),
            columns: ['start_minute', 'minutes'],
          },
          repeat: {
            apply: () => updateTask(id, {repeatEvery: null, repeatUnit: null, repeatDays: null}),
            columns: ['repeat_every', 'repeat_unit', 'repeat_days'],
          },
          alone: {apply: () => updateTask(id, {parentId: null}), columns: ['parent_id']},
          reminder: {apply: () => updateTask(id, {remindMinutes: null}), columns: ['remind_minutes']},
          star: {apply: () => updateTask(id, {starred: false}), columns: ['starred']},
        },
      };
    },
  },
  {
    fn: 'setTaskDone',
    table: 'tasks',
    seed: async () => {
      const {userId, food} = await seedUser();
      const id = await seedTask(userId, food);
      await setTaskDone(id, true, AT('11:00'));
      return {id, patches: {reopen: {apply: () => setTaskDone(id, false), columns: ['done_at']}}};
    },
  },
  {
    fn: 'updateTimeEntry',
    table: 'time_entries',
    seed: async () => {
      const {userId, food, travel} = await seedUser();
      const taskId = await createTask(userId, {title: 'Tax papers', categoryId: food});
      const now = AT('12:00');
      const id = await createTimeEntry(userId, {taskId, startAt: AT('09:30'), endAt: AT('11:00')}, now);
      return {
        id,
        empty: () => updateTimeEntry(id, {}, now),
        patches: {
          start: {apply: () => updateTimeEntry(id, {startAt: AT('09:00')}, now), columns: ['start_at']},
          end: {apply: () => updateTimeEntry(id, {endAt: AT('11:30')}, now), columns: ['end_at']},
          category: {apply: () => updateTimeEntry(id, {categoryId: travel}, now), columns: ['category_id']},
          // Time taken off its task keeps the task's name and category until it is given others.
          noTask: {apply: () => updateTimeEntry(id, {taskId: null}, now), columns: ['task_id']},
          named: {
            apply: () => updateTimeEntry(id, {taskId: null, title: 'Post office'}, now),
            columns: ['task_id', 'title'],
          },
        },
      };
    },
  },
  {
    fn: 'updateBlockRule',
    table: 'block_rules',
    // A line in use has no last day; changing it from a later day is blockService.test.ts's.
    mayBeEmpty: ['until_day'],
    seed: async () => {
      const {userId, food, travel} = await seedUser();
      const today = '2026-11-05';
      const id = await createBlockRule(
        userId,
        {title: 'Work', categoryId: food, color: '#335577', days: 62, startMinute: 540, endMinute: 1080},
        today,
      );
      const patch = async (fields: Parameters<typeof updateBlockRule>[1]): Promise<void> => {
        expect(await updateBlockRule(id, fields, today)).toBe(id);
      };
      return {
        id,
        empty: () => patch({}),
        patches: {
          title: {apply: () => patch({title: 'Office'}), columns: ['title']},
          category: {apply: () => patch({categoryId: travel}), columns: ['category_id']},
          color: {apply: () => patch({color: '#999999'}), columns: ['color']},
          days: {apply: () => patch({days: 2}), columns: ['days']},
          times: {apply: () => patch({startMinute: 600, endMinute: 900}), columns: ['start_minute', 'end_minute']},
        },
      };
    },
  },
  {
    fn: 'updateBlock',
    table: 'blocks',
    // One day's own block comes from no rule.
    mayBeEmpty: ['rule_id'],
    seed: async () => {
      const {userId, food, travel} = await seedUser();
      const id = await createBlock(userId, {
        title: 'Dentist',
        categoryId: food,
        color: '#775533',
        day: '2026-11-05',
        startAt: AT('17:00'),
        endAt: AT('18:00'),
      });
      return {
        id,
        empty: () => updateBlock(id, {}),
        patches: {
          title: {apply: () => updateBlock(id, {title: 'Doctor'}), columns: ['title']},
          category: {apply: () => updateBlock(id, {categoryId: travel}), columns: ['category_id']},
          color: {apply: () => updateBlock(id, {color: '#999999'}), columns: ['color']},
          day: {apply: () => updateBlock(id, {day: '2026-11-06'}), columns: ['day']},
          end: {apply: () => updateBlock(id, {endAt: AT('18:30')}), columns: ['end_at']},
          start: {apply: () => updateBlock(id, {startAt: AT('16:30')}), columns: ['start_at']},
        },
      };
    },
  },
  {
    fn: 'updateHabit',
    table: 'habits',
    seed: async () => {
      const {userId, food, travel} = await seedUser();
      const id = await seedHabit(userId, food);
      return {
        id,
        empty: () => updateHabit(id, {}),
        patches: {
          words: {
            apply: () => updateHabit(id, {title: 'Books', question: 'Read?', note: 'any time'}),
            columns: ['title', 'question', 'note'],
          },
          measure: {
            apply: () => updateHabit(id, {kind: 'yesNo', unit: 'hours', target: 1, targetKind: 'atMost'}),
            columns: ['kind', 'unit', 'target', 'target_kind'],
          },
          often: {apply: () => updateHabit(id, {times: 1, perDays: 2}), columns: ['times', 'per_days']},
          look: {apply: () => updateHabit(id, {icon: 'star', color: '#999999'}), columns: ['icon', 'color']},
          category: {apply: () => updateHabit(id, {categoryId: travel}), columns: ['category_id']},
          reminder: {
            apply: () => updateHabit(id, {reminderMinute: null, reminderDays: 127}),
            columns: ['reminder_minute', 'reminder_days'],
          },
          timer: {
            apply: () => updateHabit(id, {timerBy: 'category', timerTitle: '', timerMinutes: 5, takesMinutes: 10}),
            columns: ['timer_by', 'timer_title', 'timer_minutes', 'takes_minutes'],
          },
        },
      };
    },
  },
  {
    fn: 'setHabitArchived',
    table: 'habits',
    seed: async () => {
      const {userId, food} = await seedUser();
      const id = await seedHabit(userId, food);
      return {id, patches: {bringBack: {apply: () => setHabitArchived(id, false), columns: ['archived_at']}}};
    },
  },
  {
    fn: 'setHabitEntry',
    table: 'habit_entries',
    seed: async () => {
      const {userId, food} = await seedUser();
      const habit = await seedHabit(userId, food);
      await setHabitEntry(habit, '2026-11-05', {state: 'done', value: 24, source: 'timer', note: 'a good chapter'});
      const [entry] = await getEntriesOfHabit(habit);
      const say = async (what: Parameters<typeof setHabitEntry>[2]): Promise<void> => {
        expect(await setHabitEntry(habit, '2026-11-05', what)).toBe(true);
      };
      return {
        id: entry?.id ?? '',
        empty: () => say({state: 'done', value: 24, source: 'timer'}),
        patches: {
          byHand: {apply: () => say({state: 'missed', value: 0}), columns: ['state', 'value', 'source']},
          note: {
            apply: () => say({state: 'done', value: 24, source: 'timer', note: 'two'}),
            columns: ['note'],
          },
        },
      };
    },
  },
  {
    fn: 'updateTimeGoal',
    table: 'time_goals',
    seed: async () => {
      const {userId, food, travel} = await seedUser();
      const id = await createTimeGoal(userId, {title: 'Reading', categoryId: food, kind: 'atLeast', minutes: 600});
      return {
        id,
        empty: () => updateTimeGoal(id, {}),
        patches: {
          title: {apply: () => updateTimeGoal(id, {title: 'Books'}), columns: ['title']},
          category: {apply: () => updateTimeGoal(id, {categoryId: travel}), columns: ['category_id']},
          amount: {apply: () => updateTimeGoal(id, {kind: 'atMost', minutes: 60}), columns: ['kind', 'minutes']},
        },
      };
    },
  },
  {
    fn: 'updateMonthGoal',
    table: 'month_goals',
    seed: async () => {
      const {userId, food, travel} = await seedUser();
      const habitId = await seedHabit(userId, food);
      const id = await createMonthGoal(userId, '2026-11', {
        kind: 'habit',
        direction: 'atLeast',
        title: 'Read',
        categoryId: food,
        habitId,
        target: 80,
        baseline: 45,
      });
      await setMonthGoalDone(id, true, AT('20:00'));
      return {
        id,
        empty: () => updateMonthGoal(id, {}),
        patches: {
          title: {apply: () => updateMonthGoal(id, {title: 'Books'}), columns: ['title']},
          category: {apply: () => updateMonthGoal(id, {categoryId: travel}), columns: ['category_id']},
          about: {apply: () => updateMonthGoal(id, {kind: 'words', habitId: null}), columns: ['kind', 'habit_id']},
          amount: {
            apply: () => updateMonthGoal(id, {direction: 'atMost', target: 10, baseline: 20}),
            columns: ['direction', 'target', 'baseline'],
          },
        },
      };
    },
  },
  {
    fn: 'setMonthGoalDone',
    table: 'month_goals',
    mayBeEmpty: ['habit_id'],
    seed: async () => {
      const {userId, food} = await seedUser();
      const id = await createMonthGoal(userId, '2026-11', {
        kind: 'count',
        direction: 'atMost',
        title: 'Taxi',
        categoryId: food,
        habitId: null,
        target: 8,
        baseline: 14,
      });
      await setMonthGoalDone(id, true, AT('20:00'));
      return {id, patches: {reopen: {apply: () => setMonthGoalDone(id, false), columns: ['done_at']}}};
    },
  },
  {
    fn: 'updateMonthReview',
    table: 'month_reviews',
    seed: async () => {
      const {userId} = await seedUser();
      const write = (patch: Parameters<typeof updateMonthReview>[2]) => updateMonthReview(userId, '2026-11', patch);
      await write({wentWell: 'the bus', toChange: 'fewer taxis', finishedAt: AT('21:00')});
      const [review] = await database.get('month_reviews').query().fetch();
      return {
        id: review?.id ?? '',
        empty: () => write({}),
        patches: {
          wentWell: {apply: () => write({wentWell: 'cooking'}), columns: ['went_well']},
          toChange: {apply: () => write({toChange: ''}), columns: ['to_change']},
          reopen: {apply: () => write({finishedAt: null}), columns: ['finished_at']},
        },
      };
    },
  },
  {
    fn: 'updateDiaryEntry',
    table: 'diary_entries',
    seed: async () => {
      const {userId} = await seedUser();
      const id = await fullDiaryEntry(userId);
      return {
        id,
        empty: () => updateDiaryEntry(id, {}),
        patches: {
          words: {
            apply: () => updateDiaryEntry(id, {title: 'A wet morning', body: 'Rain!'}),
            columns: ['title', 'body'],
          },
          day: {apply: () => updateDiaryEntry(id, {day: '2026-11-04', minute: null}), columns: ['day', 'minute']},
          list: {apply: () => updateDiaryEntry(id, {isList: true, body: '[ ] Rain'}), columns: ['is_list', 'body']},
          look: {
            apply: () => updateDiaryEntry(id, {color: 'red', labels: ['Weather'], pinned: true}),
            columns: ['color', 'labels', 'pinned'],
          },
          photos: {apply: () => updateDiaryEntry(id, {photos: []}), columns: ['photos']},
        },
      };
    },
  },
  {
    fn: 'setDiaryArchived',
    table: 'diary_entries',
    seed: async () => {
      const {userId} = await seedUser();
      const id = await fullDiaryEntry(userId);
      return {
        id,
        patches: {
          away: {apply: () => setDiaryArchived(id, 1_900_000_000_000), columns: ['archived_at']},
        },
      };
    },
  },
  {
    fn: 'setAppKind',
    table: 'app_kinds',
    seed: async () => {
      const {userId} = await seedUser();
      const app = 'com.example.chat';
      await setAppKind(userId, app, 'chat');
      const [row] = await database.get('app_kinds').query().fetch();
      return {
        id: row?.id ?? '',
        empty: () => setAppKind(userId, app, 'chat'),
        patches: {
          kind: {
            apply: async () => {
              await setAppKind(userId, app, 'work');
              // Said again, it is the same app's one row.
              expect([...(await getAppKinds(userId))]).toEqual([[app, 'work']]);
            },
            columns: ['kind'],
          },
        },
      };
    },
  },
  {
    // A day read again a moment later: it is told whole each time.
    fn: 'saveScreenDays',
    table: 'screen_days',
    seed: async () => {
      const {userId} = await seedUser();
      const chat = {app: 'com.example.chat', name: 'Chat', ms: 600_000, opens: 1};
      const day: ScreenDay = {
        day: '2026-11-05',
        ms: 600_000,
        unlocks: 3,
        spans: [{start: AT('09:00'), end: AT('09:10')}],
        apps: [chat],
      };
      const write = (more: Partial<ScreenDay>) => saveScreenDays(userId, [{...day, ...more}]);
      await write({});
      const [row] = await database.get('screen_days').query().fetch();
      return {
        id: row?.id ?? '',
        empty: () => write({}),
        patches: {
          unlocked: {apply: () => write({unlocks: 4}), columns: ['unlocks']},
          used: {
            apply: () =>
              write({
                ms: 1_200_000,
                spans: [{start: AT('09:00'), end: AT('09:20')}],
                apps: [{...chat, ms: 1_200_000}],
              }),
            columns: ['ms', 'spans', 'apps'],
          },
        },
      };
    },
  },
];

/**
 * Every place under src/data that edits an existing row, by file. A new one fails here until
 * it has a writer above (or, for a shipped one-off repair, a reason on its line).
 */
const EDIT_SITES: Record<string, number> = {
  // updateUserById; P11: setMonthStartDay (one column, tested by userService.monthStart.test.ts).
  'services/userService.ts': 2,
  'services/currencyService.ts': 1,
  // P9: updateRule, setRulePaused, startFromToday, the rule moving on after a made row (prepareAdvance),
  // and deleteRule taking the link off the rows a rule made. Tested by recurringService.test.ts.
  // REC-1: updateRule's made expense, money in and move following the edit (writers above,
  // recurring.qa.test.tsx).
  // Phase 1 R5: undoPaid puts the rule back on the occurrence a Paid took (nextIndex, nextRun;
  // recurringService.test.ts "undoing a Paid").
  // manual-2026-12 F138 (ruling A11): prepareReopenPaid does the same when the Paid's entry is
  // deleted (nextIndex, nextRun; recurringService.test.ts "deleting the entry a Paid made").
  'services/recurringService.ts': 10,
  // P9: removing Pro data takes the link to a rule off made rows (recurringFold.test.ts).
  'services/recurringFold.ts': 1,
  // P11: removing Pro data clears the month start day (monthStartFold.test.ts).
  'services/monthStartFold.ts': 1,
  // The relabel inside updateCurrencyById; updateAccount; setAccountArchived; setDefaultAccount
  // (renameAccountKind went with the dead GroupFormScreen, X23).
  'services/accountService.ts': 4,
  // update, archive, unarchive (M14b), reorder, ensureIncomeCategory; mergeCategories: the category of the rows and
  // budgets that named the merged one, and the remaining one made active (categoryService.test.ts).
  // Spent: and of the tasks and time entries that named it.
  'services/categoryService.ts': 9,
  // D-M: updateExpenseById / updateIncome also move a let-go settlement's debt row (amount, date,
  // account), and updateDebtById its expense or money in (settleService.pair.test.ts).
  'services/expenseService.ts': 2,
  // updateTask and the entries that follow its name and category; setTaskDone; reorderTasks; deleteTask
  // letting its entries go (taskService.test.ts).
  'services/taskService.ts': 5,
  // updateBlockRule on a line that starts today, ending an older one and moving its corrections on;
  // endBlockRule; correctBlock said again; updateBlock (blockService.test.ts).
  'services/blockService.ts': 6,
  // updateHabit, setHabitArchived, reorderHabits, setHabitEntry said again; deleteHabit letting a
  // month's goal go (habitService.test.ts).
  'services/habitService.ts': 5,
  // updateTimeGoal, updateMonthGoal, setMonthGoalDone, updateMonthReview (goalService.test.ts).
  'services/goalService.ts': 4,
  // The stop of a running timer, resumeTimer, updateTimeEntry; deleteTimeEntry letting its expenses go
  // (timeService.test.ts).
  'services/timeService.ts': 4,
  'services/incomeService.ts': 2,
  // What an app is for, said again (writer above; appKindService.test.ts).
  'services/appKindService.ts': 1,
  // A day of screen time read again (writer above; screenTimeService.test.ts).
  'services/screenTimeService.ts': 1,
  // updateDiaryEntry and setDiaryArchived (writers above; diaryService.test.ts).
  'services/diaryService.ts': 2,
  'services/refundService.ts': 1,
  'services/debtorService.ts': 1,
  // renameHeading: the accounts' kind and the people's type under one heading, one batch (headingService.test.ts).
  'services/headingService.ts': 2,
  'services/debtService.ts': 3,
  'services/transferService.ts': 1,
  // updateCheckpoint; Phase 1 A1: reviseCheckpoint (balance and date, then gap and kind, in one write;
  // checkpointService.test.ts "revising a check").
  'services/checkpointService.ts': 3,
  'services/budgetService.ts': 1,
  // Pro data kept (law L9): folding extra income categories in, only on the user's own request.
  // Tested by __tests__/unit/data/services/incomeCategoryFold.test.ts (note and category only).
  'services/incomeCategoryFold.ts': 1,
  // Accounts, transfers and checkpoints (P8): entries move to the default account and a debt's
  // account is cleared, only on the user's own request. Tested by accountsFold.test.ts.
  'services/accountsFold.ts': 2,
  // The one place the planned removal is prepared, one update per row (proDataService.test.ts).
  'services/proDataService.ts': 1,
  // Data migrations that already ran on users' phones (icon and colour repairs). A shipped
  // script is never edited; a new one is a new line here and a decision about what it may touch.
  'dataMigrations/scripts/001_sanitize_icon_color.ts': 2,
  'dataMigrations/scripts/002_remap_category_colors.ts': 2,
};

const filesUnder = (dir: string): string[] =>
  readdirSync(dir).flatMap(name => {
    const full = `${dir}/${name}`;
    return statSync(full).isDirectory() ? filesUnder(full) : name.endsWith('.ts') ? [full] : [];
  });

const label = (writer: Writer): string => `${writer.fn} on ${writer.table}`;

beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});

describe('every writer is covered', () => {
  it('lists every exported update service', () => {
    const dir = fromRoot('src', 'data', 'services');
    const exported = readdirSync(dir)
      .filter(file => file.endsWith('.ts'))
      .flatMap(file => [...readFileSync(`${dir}/${file}`, 'utf8').matchAll(/^export const (update[A-Z]\w*)/gm)])
      .map(match => match[1])
      .sort();
    const listed = [...new Set(WRITERS.map(writer => writer.fn).filter(fn => fn.startsWith('update')))].sort();
    expect(listed).toEqual(exported);
  });

  it('accounts for every place in the data layer that edits a stored row', () => {
    const root = fromRoot('src', 'data');
    const sites: Record<string, number> = {};
    for (const file of filesUnder(root)) {
      const count = readFileSync(file, 'utf8')
        .split('\n')
        .filter(line => !/^\s*(\*|\/\/|\/\*)/.test(line) && /\.(update|prepareUpdate)\(/.test(line)).length;
      if (count > 0) {
        sites[file.slice(root.length + 1)] = count;
      }
    }
    expect(sites).toEqual(EDIT_SITES);
  });

  it('has a writer for every table', () => {
    expect([...new Set(WRITERS.map(writer => writer.table))].sort()).toEqual(Object.keys(schema.tables).sort());
  });
});

describe.each(WRITERS.map(writer => [label(writer), writer] as const))('%s', (_label, writer) => {
  it('edits a row that has every column filled, so a column it wiped would show', async () => {
    const {id} = await writer.seed();
    const raw = await rawOf(writer.table, id);
    const empty = columnsOf(writer.table).filter(
      column => (raw[column] === null || raw[column] === undefined || raw[column] === '') && column !== UPDATED_AT,
    );
    expect(empty).toEqual(writer.mayBeEmpty ?? []);
  });

  it('changes nothing when given nothing to change', async () => {
    const {id, empty} = await writer.seed();
    if (!empty) {
      return;
    }
    const before = await rawOf(writer.table, id);
    await empty();
    expect(changedColumns(writer.table, before, await rawOf(writer.table, id))).toEqual([]);
  });

  it('changes only the columns each edit names', async () => {
    const {patches} = await writer.seed();
    const touched: Record<string, string[]> = {};
    const expected: Record<string, string[]> = {};
    for (const name of Object.keys(patches)) {
      // A fresh row per edit, so one edit's change cannot hide another's.
      await database.write(async () => {
        await database.unsafeResetDatabase();
      });
      const seeded = await writer.seed();
      const patch = seeded.patches[name];
      if (!patch) {
        throw new Error(`the seed lost the ${name} edit`);
      }
      const before = await rawOf(writer.table, seeded.id);
      await patch.apply();
      touched[name] = changedColumns(writer.table, before, await rawOf(writer.table, seeded.id));
      expected[name] = [...patch.columns].sort();
    }
    expect(touched).toEqual(expected);
  });
});
