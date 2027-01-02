/**
 * Backup format v6 is CLOSED (launch item A-02, 2026-12-12). The envelope a 3.0.0 phone writes and
 * reads (the JSON file, and the content of a `.zbak`) may not gain, lose or rename a field: 3.0.0's
 * reader is a plain `z.object`, so it would drop a field a later release added to v6 without a
 * word, and the data would be gone when the file was restored there. A change to the shape is
 * format 7, which 3.0.0 refuses with its "newer version" message.
 *
 * Spent writes format 7: v6 and nothing taken from it, plus the lists in V7_ADDS below. So a 3.0.0
 * file restores here whole, and 3.0.0 refuses a Spent file instead of losing the time in it.
 *
 * Held three ways, against 3.0.0's own reader frozen in frozen/v3.0.0 (never edit it):
 * 1. the list of every field, frozen/v3.0.0/fields.json, must equal the frozen reader's and today's;
 * 2. a hand-written file carrying every field (frozen/v3.0.0/full-v6-file.json) must come through
 *    both readers whole: a field today's reader no longer knows would be missing;
 * 3. a file today's export writes from a database that uses every field must come through the
 *    frozen reader whole: a field today's writer adds would be missing.
 */
import fs from 'node:fs';
import path from 'node:path';
import {database} from '../../src/data/database/database';
import {defaultAccountId} from '../../src/data/database/defaultAccount';
import {defaultIncomeCategoryId} from '../../src/data/database/defaultIncomeCategory';
import {CURRENT_EXPORT_VERSION, isEnvelopeTooNew} from '../../src/data/backup/export/format';
import {generateUniqueKey, isValidExportKey} from '../../src/data/backup/export/key';
import {exportEnvelopeSchema, validateExportEnvelope} from '../../src/data/backup/export/validate';
import {getAllData} from '../../src/data/services/getService';
import {createAccount} from '../../src/data/services/accountService';
import {setMonthStartDay} from '../../src/data/services/userService';
import {createRefund} from '../../src/data/services/refundService';
import {createRule, materialiseDue} from '../../src/data/services/recurringService';
import {createTransfer} from '../../src/data/services/transferService';
import {createCheckpoint} from '../../src/data/services/checkpointService';
import {settlePerson} from '../../src/data/services/settleService';
import {normalizeDebtType} from '../../src/domain/debtType';
import {MAX_AMOUNT, MAX_TEXT} from '../../src/domain/limits';
import {toMoneyUnits} from '../../src/domain/money';
import {isCalendarDay} from '../../src/domain/dates';
import {MAX_MONTH_START_DAY} from '../../src/domain/period';
import {CADENCES, MAX_INTERVAL, RULE_TARGETS} from '../../src/domain/recurrence';
import * as services from '../harness/services';
import {seedIncomeCategory} from '../harness/incomeCategories';
import {exportEnvelopeSchema as frozenSchema, validateExportEnvelope as validate300} from './frozen/v3.0.0/validate';
import {isValidExportKey as isValidKey300} from './frozen/v3.0.0/key';
import {CURRENT_EXPORT_VERSION as VERSION_300, isEnvelopeTooNew as isTooNew300} from './frozen/v3.0.0/format';
import * as pinned from './frozen/v3.0.0/pinned';

const FROZEN = path.join(__dirname, 'frozen', 'v3.0.0');
const readJson = (name: string): unknown => JSON.parse(fs.readFileSync(path.join(FROZEN, name), 'utf8'));

/** The slice of a zod 4 schema this walk reads (its public `def`). */
interface Node {
  def: {
    type: string;
    shape?: Record<string, Node>;
    element?: Node;
    items?: Node[];
    rest?: Node | null;
    innerType?: Node;
    in?: Node;
    entries?: Record<string, string>;
  };
}

/**
 * Every field a reader knows, one line each: `data.accounts[].kind: string?`. `?` may be left out,
 * `|null` may be null, `=default` is filled in when missing, `→transform` is rewritten on read.
 */
const fieldsOf = (schema: Node, at = '', flags = ''): string[] => {
  const {def} = schema;
  switch (def.type) {
    case 'optional':
      return fieldsOf(def.innerType ?? schema, at, `${flags}?`);
    case 'nullable':
      return fieldsOf(def.innerType ?? schema, at, `${flags}|null`);
    case 'default':
      return fieldsOf(def.innerType ?? schema, at, `${flags}=default`);
    case 'pipe':
      return fieldsOf(def.in ?? schema, at, `${flags}→transform`);
    case 'object':
      return [
        ...(at ? [`${at}: object${flags}`] : []),
        ...Object.entries(def.shape ?? {}).flatMap(([key, child]) => fieldsOf(child, at ? `${at}.${key}` : key)),
      ];
    case 'array':
      return [`${at}: array${flags}`, ...fieldsOf(def.element ?? schema, `${at}[]`)];
    case 'tuple': {
      // `users`: one row required, any number after it, all of one shape.
      const [first] = def.items ?? [];
      const rows = fieldsOf(first ?? schema, `${at}[]`);
      if (!first || !def.rest || fieldsOf(def.rest, `${at}[]`).join() !== rows.join()) {
        throw new Error(`${at}: the first row and the rest are not one shape`);
      }
      return [`${at}: tuple${flags}`, ...rows];
    }
    case 'enum':
      return [`${at}: enum(${Object.keys(def.entries ?? {}).join('|')})${flags}`];
    default:
      return [`${at}: ${def.type}${flags}`];
  }
};

/** A field line without its type: the path alone. */
const pathOf = (line: string): string => line.slice(0, line.indexOf(':'));

/** Every path a JSON value holds, arrays as `[]`. */
const pathsIn = (value: unknown, at = ''): string[] => {
  if (Array.isArray(value)) {
    return [at, ...value.flatMap(item => pathsIn(item, `${at}[]`))];
  }
  if (value !== null && typeof value === 'object') {
    return [
      ...(at ? [at] : []),
      ...Object.entries(value).flatMap(([key, child]) => pathsIn(child, at ? `${at}.${key}` : key)),
    ];
  }
  return [at];
};

const sorted = (list: Iterable<string>): string[] => [...new Set(list)].sort();

// zod's own types are generic over each schema; the walk needs only `def`, which every schema has.
const FROZEN_FIELDS = fieldsOf(frozenSchema as unknown as Node);
// Cast: the walk reads zod's own schema tree, which Node describes; the schema type does not expose it.
const TODAY_FIELDS = fieldsOf(exportEnvelopeSchema as unknown as Node);
const EVERY_PATH = sorted(FROZEN_FIELDS.map(pathOf));

/** All that format 7 adds to v6: tasks, stretches of time, and the stretch an expense was paid during. */
const V7_ADDS = [
  'data.expenses[].timeEntry: string?',
  'data.tasks: array=default',
  'data.tasks[]: object',
  'data.tasks[].ref: string',
  'data.tasks[].title: string',
  'data.tasks[].note: string',
  'data.tasks[].category: object?',
  'data.tasks[].category.name: string',
  'data.tasks[].plannedDay: string?',
  'data.tasks[].doneAt: number?',
  'data.tasks[].sortOrder: number',
  'data.tasks[].createdAt: number?',
  'data.tasks[].updatedAt: number?',
  'data.timeEntries: array=default',
  'data.timeEntries[]: object',
  'data.timeEntries[].ref: string',
  'data.timeEntries[].task: string?',
  'data.timeEntries[].title: string',
  'data.timeEntries[].category: object?',
  'data.timeEntries[].category.name: string',
  'data.timeEntries[].startAt: number',
  'data.timeEntries[].endAt: number|null',
  'data.timeEntries[].createdAt: number?',
  'data.timeEntries[].updatedAt: number?',
];

/** All that format 8 adds to 7: how a task is planned, time blocks, habits, goals and monthly reviews. */
const stamps = (at: string): string[] => [`${at}.createdAt: number?`, `${at}.updatedAt: number?`];
const category = (at: string): string[] => [`${at}.category: object?`, `${at}.category.name: string`];
const V8_ADDS = [
  'data.tasks[].startMinute: number?',
  'data.tasks[].minutes: number?',
  'data.tasks[].repeatEvery: number?',
  'data.tasks[].repeatUnit: enum(day|week|month|year)?',
  'data.tasks[].repeatDays: number?',
  'data.tasks[].parent: string?',
  'data.tasks[].remindMinutes: number?',
  'data.tasks[].starred: boolean?',
  'data.blockRules: array=default',
  'data.blockRules[]: object',
  'data.blockRules[].ref: string',
  'data.blockRules[].title: string',
  ...category('data.blockRules[]'),
  'data.blockRules[].color: string',
  'data.blockRules[].days: number',
  'data.blockRules[].startMinute: number',
  'data.blockRules[].endMinute: number',
  'data.blockRules[].fromDay: string',
  'data.blockRules[].untilDay: string?',
  ...stamps('data.blockRules[]'),
  'data.blocks: array=default',
  'data.blocks[]: object',
  'data.blocks[].rule: string?',
  'data.blocks[].title: string',
  ...category('data.blocks[]'),
  'data.blocks[].color: string',
  'data.blocks[].day: string',
  'data.blocks[].startAt: number',
  'data.blocks[].endAt: number',
  'data.blocks[].skipped: boolean',
  ...stamps('data.blocks[]'),
  'data.habits: array=default',
  'data.habits[]: object',
  'data.habits[].ref: string',
  'data.habits[].title: string',
  'data.habits[].question: string',
  'data.habits[].note: string',
  'data.habits[].kind: enum(yesNo|number)',
  'data.habits[].unit: string',
  'data.habits[].target: number',
  'data.habits[].targetKind: enum(atLeast|atMost)',
  'data.habits[].times: number',
  'data.habits[].perDays: number',
  ...category('data.habits[]'),
  'data.habits[].icon: string?',
  'data.habits[].color: string',
  'data.habits[].reminderMinute: number?',
  'data.habits[].reminderDays: number',
  'data.habits[].timerBy: enum(none|title|category)',
  'data.habits[].timerTitle: string',
  'data.habits[].timerMinutes: number',
  'data.habits[].takesMinutes: number',
  'data.habits[].archivedAt: number?',
  'data.habits[].sortOrder: number',
  ...stamps('data.habits[]'),
  'data.habitEntries: array=default',
  'data.habitEntries[]: object',
  'data.habitEntries[].habit: string',
  'data.habitEntries[].day: string',
  'data.habitEntries[].state: enum(done|missed|skipped)',
  'data.habitEntries[].value: number',
  'data.habitEntries[].source: enum(hand|timer|import)',
  'data.habitEntries[].note: string',
  ...stamps('data.habitEntries[]'),
  'data.timeGoals: array=default',
  'data.timeGoals[]: object',
  'data.timeGoals[].title: string',
  ...category('data.timeGoals[]'),
  'data.timeGoals[].kind: enum(atLeast|atMost)',
  'data.timeGoals[].minutes: number',
  ...stamps('data.timeGoals[]'),
  'data.monthGoals: array=default',
  'data.monthGoals[]: object',
  'data.monthGoals[].month: string',
  // v10 adds 'screen' to these.
  'data.monthGoals[].kind: enum(money|count|time|screen|habit|words)',
  'data.monthGoals[].direction: enum(atLeast|atMost)',
  'data.monthGoals[].title: string',
  ...category('data.monthGoals[]'),
  'data.monthGoals[].habit: string?',
  'data.monthGoals[].target: number',
  'data.monthGoals[].baseline: number',
  'data.monthGoals[].doneAt: number?',
  'data.monthGoals[].sortOrder: number',
  ...stamps('data.monthGoals[]'),
  'data.monthReviews: array=default',
  'data.monthReviews[]: object',
  'data.monthReviews[].month: string',
  'data.monthReviews[].wentWell: string',
  'data.monthReviews[].toChange: string',
  'data.monthReviews[].finishedAt: number?',
  ...stamps('data.monthReviews[]'),
];
/** All that format 9 adds to 8: what an entry was made in, when it was not the user's own currency. */
const paidIn = (at: string): string[] => [
  `${at}.paidIn: object?`,
  `${at}.paidIn.currency: string`,
  `${at}.paidIn.amount: number`,
  `${at}.paidIn.rate: number`,
];
const V9_ADDS = [...paidIn('data.expenses[]'), ...paidIn('data.incomes[]')];
/** All that format 10 adds to 9: screen time, a day at a time. */
const V10_ADDS = [
  'data.screenDays: array=default',
  'data.screenDays[]: object',
  'data.screenDays[].day: string',
  'data.screenDays[].ms: number',
  'data.screenDays[].unlocks: number',
  'data.screenDays[].spans: string',
  'data.screenDays[].apps: array',
  'data.screenDays[].apps[]: object',
  'data.screenDays[].apps[].app: string',
  'data.screenDays[].apps[].name: string',
  'data.screenDays[].apps[].ms: number',
  'data.screenDays[].apps[].opens: number',
  ...stamps('data.screenDays[]'),
];
/** All that format 11 adds to 10: the diary. */
const V11_ADDS = [
  'data.diaryEntries: array=default',
  'data.diaryEntries[]: object',
  'data.diaryEntries[].day: string',
  'data.diaryEntries[].minute: number?',
  'data.diaryEntries[].title: string',
  'data.diaryEntries[].body: string',
  'data.diaryEntries[].isList: boolean',
  'data.diaryEntries[].color: enum(|red|orange|yellow|green|teal|blue|purple|pink|brown)',
  'data.diaryEntries[].labels: array',
  'data.diaryEntries[].labels[]: string',
  'data.diaryEntries[].photos: array',
  'data.diaryEntries[].photos[]: object',
  'data.diaryEntries[].photos[].name: string',
  'data.diaryEntries[].photos[].width: number',
  'data.diaryEntries[].photos[].height: number',
  'data.diaryEntries[].pinned: boolean',
  'data.diaryEntries[].archivedAt: number?',
  ...stamps('data.diaryEntries[]'),
];
/** All that format 12 adds to 11: when each app was in front. */
const V12_ADDS = ['data.screenDays[].apps[].spans: string?'];
/** All that format 13 adds to 12: the pictures of a receipt, and what an app is for. */
const V13_ADDS = [
  'data.expenses[].receipts: array?',
  'data.expenses[].receipts[]: object',
  'data.expenses[].receipts[].name: string',
  'data.expenses[].receipts[].width: number',
  'data.expenses[].receipts[].height: number',
  'data.appKinds: array=default',
  'data.appKinds[]: object',
  'data.appKinds[].app: string',
  'data.appKinds[].kind: enum(other|study|work|chat|social|video|music|reading|games|maps|shopping)',
  ...stamps('data.appKinds[]'),
];
const ADDED = [...V7_ADDS, ...V8_ADDS, ...V9_ADDS, ...V10_ADDS, ...V11_ADDS, ...V12_ADDS, ...V13_ADDS];

/** The lists no v6 file has. */
const LATER_LISTS = {
  tasks: [],
  timeEntries: [],
  blockRules: [],
  blocks: [],
  habits: [],
  habitEntries: [],
  timeGoals: [],
  monthGoals: [],
  monthReviews: [],
  screenDays: [],
  diaryEntries: [],
  appKinds: [],
};

/** A v6 file as today's reader hands it on: the same, with none of what came later. */
const asReadToday = (file: unknown): unknown => {
  // Cast: a parsed backup file is a plain object with its lists under `data`.
  const envelope = file as {data: Record<string, unknown>};
  return {...envelope, data: {...envelope.data, ...LATER_LISTS}};
};

/** What 3.0.0's restore screen shows for a picked, parsed file, in its own order (useExistingUser.ts). */
const restoreOn300 = (
  file: unknown,
): 'existingUser.invalidExport' | 'existingUser.invalidKey' | 'existingUser.newerVersion' | 'restores' => {
  const validation = validate300(file);
  if (!validation.success || !validation.data) {
    return 'existingUser.invalidExport';
  }
  if (!isValidKey300(validation.data.key)) {
    return 'existingUser.invalidKey';
  }
  if (isTooNew300(validation.data.version)) {
    return 'existingUser.newerVersion';
  }
  return 'restores';
};

describe('the v6 envelope’s fields are closed', () => {
  it('the frozen list is the frozen 3.0.0 reader’s: 132 lines, none added, removed, renamed or retyped', () => {
    expect(FROZEN_FIELDS).toEqual(readJson('fields.json'));
  });

  it('today’s reader knows every one of those fields, each of the same type, and besides them only what v7 to v13 add', () => {
    expect(TODAY_FIELDS.filter(line => !ADDED.includes(line))).toEqual(readJson('fields.json'));
    expect(sorted(TODAY_FIELDS.filter(line => !FROZEN_FIELDS.includes(line)))).toEqual(sorted(ADDED));
  });

  it('today’s app writes version 13 and accepts 6 to 13, and nothing higher', () => {
    expect(CURRENT_EXPORT_VERSION).toBe(13);
    expect(VERSION_300).toBe(6);
    expect(isEnvelopeTooNew(6)).toBe(false);
    expect(isEnvelopeTooNew(7)).toBe(false);
    expect(isEnvelopeTooNew(8)).toBe(false);
    expect(isEnvelopeTooNew(9)).toBe(false);
    expect(isEnvelopeTooNew(10)).toBe(false);
    expect(isEnvelopeTooNew(11)).toBe(false);
    expect(isEnvelopeTooNew(13)).toBe(false);
    expect(isEnvelopeTooNew(14)).toBe(true);
  });

  it('the values the frozen reader pins are today’s: a bound changed in src/domain is a format change too', () => {
    expect({
      MAX_AMOUNT: pinned.MAX_AMOUNT,
      MAX_TEXT: pinned.MAX_TEXT,
      MAX_MONTH_START_DAY: pinned.MAX_MONTH_START_DAY,
      MAX_INTERVAL: pinned.MAX_INTERVAL,
      CADENCES: [...pinned.CADENCES],
      RULE_TARGETS: [...pinned.RULE_TARGETS],
    }).toEqual({
      MAX_AMOUNT,
      MAX_TEXT,
      MAX_MONTH_START_DAY,
      MAX_INTERVAL,
      CADENCES: [...CADENCES],
      RULE_TARGETS: [...RULE_TARGETS],
    });
    for (const amount of [0, 0.00004, 0.00005, 1.23456, 1e13]) {
      expect(pinned.toMoneyUnits(amount)).toBe(toMoneyUnits(amount));
    }
    for (const day of ['2026-02-28', '2026-02-29', '2024-02-29', '2026-11-31', '2026-1-01', 'x']) {
      expect({day, ok: pinned.isCalendarDay(day)}).toEqual({day, ok: isCalendarDay(day)});
    }
    for (const type of ['Borrow', 'borrowing', ' BORROW ', 'Lend', 'lent', '', 'x']) {
      expect(pinned.normalizeDebtType(type)).toBe(normalizeDebtType(type));
    }
  });
});

describe('a file carrying every v6 field (frozen/v3.0.0/full-v6-file.json)', () => {
  const file = readJson('full-v6-file.json');

  it('really carries every field the format has', () => {
    expect(sorted(pathsIn(file))).toEqual(EVERY_PATH);
  });

  it('comes through 3.0.0’s reader whole: every field kept, none changed', () => {
    const result = validate300(file);
    expect(result.error).toBeUndefined();
    expect(result.data).toEqual(file);
    expect(restoreOn300(file)).toBe('restores');
  });

  it('comes through today’s reader whole: a field a later change dropped or renamed would be missing here', () => {
    const result = validateExportEnvelope(file);
    expect(result.error).toBeUndefined();
    expect(result.data).toEqual(asReadToday(file));
  });

  it('a field v6 does not have is dropped by both readers without a word: why a new field must be version 7', () => {
    // Cast: a JSON copy of the fixture, whose data holds an expenses array; a wrong shape fails the assertions below.
    const withMore = JSON.parse(JSON.stringify(file)) as {data: {expenses: Array<Record<string, unknown>>}};
    const [expense] = withMore.data.expenses;
    if (!expense) {
      throw new Error('the file has no expense');
    }
    expense['tags'] = 'work,travel';
    expect(validate300(withMore)).toEqual({success: true, data: file});
    expect(validateExportEnvelope(withMore)).toEqual({success: true, data: asReadToday(file)});
  });

  it('marked a version too new, each app refuses it with its "newer version" message and restores none of it', () => {
    // Cast: a parsed backup file is a plain object.
    const marked = (version: number) => ({...(file as Record<string, unknown>), version});
    expect(restoreOn300(marked(7))).toBe('existingUser.newerVersion');
    const today = validateExportEnvelope(marked(CURRENT_EXPORT_VERSION + 1));
    expect(today.success).toBe(true);
    expect(isValidExportKey(today.data?.key)).toBe(true);
    expect(isEnvelopeTooNew(today.data?.version)).toBe(true);
  });

  it.each([
    ['a negative amount', (d: Draft) => Object.assign(d.data.expenses[0] ?? {}, {amount: -1})],
    ['a day off the calendar', (d: Draft) => Object.assign(d.data.transfers[0] ?? {}, {date: '2026-02-31'})],
    ['a month start day of 29', (d: Draft) => Object.assign(d.data.users[0] ?? {}, {monthStartDay: 29})],
    ['an unknown cadence', (d: Draft) => Object.assign(d.data.recurring[0] ?? {}, {cadence: 'hourly'})],
    [
      'a rule that ends before it starts',
      (d: Draft) => Object.assign(d.data.recurring[0] ?? {}, {endDate: '2026-10-01'}),
    ],
    ['text of 201 characters', (d: Draft) => Object.assign(d.data.categories[0] ?? {}, {name: 'x'.repeat(201)})],
    ['no user', (d: Draft) => d.data.users.splice(0)],
  ])('3.0.0 and today refuse the same file with the same words: %s', (_what, spoil) => {
    // Cast: a JSON copy of the fixture, edited below as a Draft.
    const spoiled = JSON.parse(JSON.stringify(file)) as Draft;
    spoil(spoiled);
    const then = validate300(spoiled);
    expect(then.success).toBe(false);
    expect(validateExportEnvelope(spoiled)).toEqual(then);
  });
});

/** The full file, loosely typed, for the cases that spoil one field of it. */
interface Draft {
  data: Record<'users' | 'categories' | 'expenses' | 'transfers' | 'recurring', Array<Record<string, unknown>>>;
}

describe('a file today’s export writes from a database that uses every v6 field', () => {
  let file: unknown;

  beforeAll(async () => {
    await services.deleteAllData();
    const userId = await services.createUser('Asha', 'asha@example.com');
    await services.createCurrency('INR', '₹', 'Indian Rupee', userId);
    await setMonthStartDay(userId, 7);
    const cash = defaultAccountId(userId);
    const bank = await createAccount(userId, {
      name: 'HDFC',
      type: 'bank',
      openingBalance: 5000,
      openingDate: '2026-10-01',
      icon: 'landmark',
      color: '#224466',
      kind: 'Salary',
    });
    const food = await services.createCategory('Food', userId, 'pizza', '#111111', 'expense');
    await seedIncomeCategory(userId, 'freelance', {name: 'Freelance'});
    const lunch = await services.createExpense(userId, 'Lunch', 250, 'with Rohit', food, '2026-11-05T10:00:00', {
      accountId: bank,
    });
    // A refund to another account than its expense's: the only refund that names one.
    await createRefund(lunch, {amount: 50, date: '2026-11-06T09:00:00', note: 'cold', accountId: cash});
    await services.createIncome(userId, {
      categoryId: 'freelance',
      amount: 200,
      date: '2026-11-02',
      note: 'logo',
      accountId: bank,
    });
    await services.upsertBudget(
      userId,
      4000,
      {kind: 'recurring', start: '2026-11'},
      {budgetType: 'category', categoryId: food},
    );
    await createTransfer(userId, {
      fromAccountId: bank,
      toAccountId: cash,
      amount: 750,
      date: '2026-11-06',
      note: 'ATM',
    });
    await createCheckpoint(userId, {
      accountId: bank,
      balance: 4000,
      date: '2026-11-08',
      gap: 0,
      kind: 'adjustment',
      note: '',
    });
    // One rule of each target, each due once by the 2nd, so each makes a row that names it.
    const rule = {cadence: 'monthly', interval: 1, startDate: '2026-11-01', remindDaysBefore: 2} as const;
    await createRule(
      userId,
      {
        ...rule,
        target: 'expense',
        title: 'Rent',
        categoryId: food,
        accountId: bank,
        toAccountId: null,
        amount: 18000,
        endDate: '2027-10-31',
      },
      '2026-10-30',
    );
    await createRule(
      userId,
      {
        ...rule,
        target: 'income',
        title: 'Salary',
        categoryId: defaultIncomeCategoryId(userId),
        accountId: bank,
        toAccountId: null,
        amount: 50000,
        endDate: null,
      },
      '2026-10-30',
    );
    await createRule(
      userId,
      {
        ...rule,
        target: 'transfer',
        title: 'SIP',
        categoryId: '',
        accountId: bank,
        toAccountId: cash,
        amount: 1000,
        endDate: null,
      },
      '2026-10-30',
    );
    expect((await materialiseDue(userId, '2026-11-02')).written).toBe(3);
    // Two let-go settlements: one makes an expense (they owed), one money in (the user owed).
    const rohit = await services.createDebtor('Rohit', userId, 'user', 'Person', '#555555');
    await services.createDebt(userId, 500, 'Rent', rohit, '2026-11-04T09:00:00', 'Lend', {accountId: bank});
    await settlePerson(userId, {
      debtorId: rohit,
      amount: 200,
      date: '2026-11-07T10:00:00',
      way: 'letGo',
      categoryId: food,
      description: 'Settled up',
      title: 'Rohit',
    });
    const meera = await services.createDebtor('Meera', userId, 'user', 'Person', '#666666');
    await services.createDebt(userId, 300, 'Tickets', meera, '2026-11-04T09:00:00', 'Borrow', {accountId: bank});
    await settlePerson(userId, {
      debtorId: meera,
      amount: 100,
      date: '2026-11-07T11:00:00',
      way: 'letGo',
      categoryId: defaultIncomeCategoryId(userId),
      description: 'Settled up',
      title: 'Meera',
    });
    expect(await database.get('recurring_rules').query().fetchCount()).toBe(3);
    const data = await getAllData();
    // A file as the export writes it: through JSON, as on disk.
    file = JSON.parse(JSON.stringify({key: generateUniqueKey(), version: CURRENT_EXPORT_VERSION, data}));
  });

  it('uses every field v6 has, so nothing below is true only because a field was absent', () => {
    expect(EVERY_PATH.filter(at => !pathsIn(file).includes(at))).toEqual([]);
  });

  it('holds besides them only what v7 to v13 add: here, empty lists', () => {
    expect(sorted(pathsIn(file)).filter(at => !EVERY_PATH.includes(at))).toEqual(
      sorted(Object.keys(LATER_LISTS).map(list => `data.${list}`)),
    );
  });

  it('is refused by 3.0.0 as newer, which reads its v6 part whole: nothing there was changed', () => {
    const result = validate300(file);
    expect(result.error).toBeUndefined();
    expect(asReadToday(result.data)).toEqual(file);
    expect(restoreOn300(file)).toBe('existingUser.newerVersion');
  });

  it('comes through today’s reader whole', () => {
    expect(validateExportEnvelope(file)).toEqual({success: true, data: file});
  });
});
