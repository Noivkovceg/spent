import {z} from 'zod';
import {normalizeDebtType} from '../../../domain/debtType';
import {APP_KINDS} from '../../../domain/appKinds';
import {DIARY_COLORS, MAX_LABELS, MAX_PHOTOS, PHOTO_NAME} from '../../../domain/diary';
import {MAX_AMOUNT, MAX_DIARY, MAX_NOTE, MAX_TEXT} from '../../../domain/limits';
import {toMoneyUnits} from '../../../domain/money';
import {isCalendarDay} from '../../../domain/dates';
import {MAX_MONTH_START_DAY} from '../../../domain/period';
import {CADENCES, MAX_INTERVAL, RULE_TARGETS} from '../../../domain/recurrence';
import {BOUNDS, HABIT_KINDS, HABIT_SOURCES, HABIT_STATES, TIMER_LINKS} from '../../../domain/habits';
import {GOAL_KINDS} from '../../../domain/goals';
import {REPEAT_UNITS} from '../../../domain/time';

/**
 * Bounds on what a backup may contain (L7, v2.7.1). The UI can never produce
 * a negative amount or a date outside `YYYY-MM-DD…`, but a hand-edited or
 * foreign file could; such rows used to import, count towards totals and
 * never match a month query, which looks like lost data. Rejections name the
 * field. 200 characters is far above every UI cap (titles 25, descriptions
 * 50 — i18n/validationSchema.ts — and category names shorter still) while
 * refusing multi-kilobyte blobs; the amount bound is above the UI's
 * 10^(9+decimals) major-unit limit.
 */
const MAX_FIELD = MAX_TEXT;
/** v8: the longest length of time in minutes (a year), and the most days a habit counts over. */
const MAX_MINUTES = 527_040;
const MAX_HABIT_DAYS = 366;
// zod 4's z.number() already rejects NaN and ±Infinity.
const amount = z
  .number({error: 'must be a number'})
  .nonnegative({error: 'must not be negative'})
  .max(MAX_AMOUNT, {error: 'must be at most 10,000,000,000,000'});
const field = z.string({error: 'must be text'}).max(MAX_FIELD, {error: `must be at most ${MAX_FIELD} characters`});
/** Strictly more than zero: refunds and incomes (v5) never store 0 (R1). Expenses keep 2.7.1's rule. */
const positiveAmount = amount.positive({error: 'must be more than 0'});
/** Epoch milliseconds (v5 timestamps); optional everywhere, derived from the row's date when absent. */
const timestamp = z.number({error: 'must be a number'}).int().nonnegative().max(8.64e15);
/** Local ISO date (real month and day), with or without a time part. */
const isoDate = field.regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])/, {error: 'must be a YYYY-MM-DD date'});
/** Budget month key: 'YYYY-MM', 'recurring:YYYY-MM', or the legacy 'recurring'. */
const budgetMonth = field.regex(/^\d{4}-(0[1-9]|1[0-2])$|^recurring(:\d{4}-(0[1-9]|1[0-2]))?$/, {
  error: 'must be YYYY-MM or recurring:YYYY-MM',
});

/** A calendar day only, 'YYYY-MM-DD': income has no time of day. */
const isoDay = field.regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, {error: 'must be a YYYY-MM-DD day'});
/**
 * v6 (3.0) dates: also on the calendar (not 2026-02-31). Balances are worked out
 * from these days; no older file has them, so nothing that restored before is refused.
 */
const calendarDay = isoDay.refine((value): boolean => isCalendarDay(value), {error: 'must be a day on the calendar'});

const userSchema = z.object({
  username: field,
  email: field,
  // v6 (P11). The day the user's month starts on; omitted means the 1st.
  monthStartDay: z
    .number({error: 'must be a number'})
    .int()
    .min(1, {error: 'must be 1 to 28'})
    .max(MAX_MONTH_START_DAY, {error: 'must be 1 to 28'})
    .optional(),
});

const categorySchema = z.object({
  name: field,
  categoryStatus: z.boolean().optional(),
  icon: field.optional(),
  color: field.optional(),
  // v5. Files before v5 have expense categories only.
  kind: z.enum(['expense', 'income'], {error: "must be 'expense' or 'income'"}).default('expense'),
  sortOrder: z.number({error: 'must be a number'}).int().nonnegative().optional(),
});

/** v5: an account, referenced from entries by name. Opening balance may be negative (a card). */
const accountSchema = z.object({
  name: field,
  type: field,
  currency: field,
  openingBalance: z.number({error: 'must be a number'}).min(-MAX_AMOUNT).max(MAX_AMOUNT),
  openingDate: isoDay.nullable(),
  isDefault: z.boolean(),
  accountStatus: z.boolean(),
  sortOrder: z.number({error: 'must be a number'}).int().nonnegative(),
  icon: field,
  color: field,
  // v6 (held and owed): the user's own label. Left out when there is none.
  kind: field.optional(),
});

/** v5: money that came back, nested in its expense (it cannot exist without one). */
const refundSchema = z.object({
  amount: positiveAmount,
  date: isoDate,
  note: field,
  createdAt: timestamp.optional(),
  updatedAt: timestamp.optional(),
  // v6. The account the money came back to, named only when it is not the expense's own.
  account: field.optional(),
});

/** v9: what was handed over when it was not the user's own currency; `amount` beside it is what that came to. */
const paidInSchema = z.object({
  currency: field,
  amount: positiveAmount,
  rate: z.number({error: 'must be a number'}).positive().max(MAX_AMOUNT),
});

/** A picture, by its file's name: the files are beside the JSON, not in it (docs/BACKUP_FORMAT.md). */
const photoSchema = z.object({
  name: z.string().regex(PHOTO_NAME, {error: 'must be the name of a picture'}),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

const expenseSchema = z.object({
  title: field,
  amount,
  description: field.optional(),
  category: z.object({name: field}),
  date: isoDate,
  // v5. `account` is omitted for the default account; refunds when there are none.
  account: field.optional(),
  createdAt: timestamp.optional(),
  updatedAt: timestamp.optional(),
  refunds: z.array(refundSchema).optional(),
  // v6 (P9). The `ref` of the recurring rule that made it; omitted when entered by hand.
  recurring: field.optional(),
  // v6 (D-M). A let-go settlement's handle, shared with its debt row; omitted on every other expense.
  settlement: field.optional(),
  // v7. The `ref` of the time entry it was paid during; omitted when there was none.
  timeEntry: field.optional(),
  // v9. Omitted when it was paid in the user's own currency.
  paidIn: paidInSchema.optional(),
  // v13. Pictures of its receipt; omitted when there are none.
  receipts: z.array(photoSchema).max(MAX_PHOTOS).optional(),
});

/** v5: money that came in. `category` names a category of kind 'income'. */
const incomeSchema = z.object({
  amount: positiveAmount,
  date: isoDay,
  category: z.object({name: field}),
  note: field,
  account: field.optional(),
  createdAt: timestamp.optional(),
  updatedAt: timestamp.optional(),
  // v6 (P9): the rule that made it, as for expenses.
  recurring: field.optional(),
  // v6 (D-M): a let-go settlement's handle, as for expenses.
  settlement: field.optional(),
  // v9, as for expenses.
  paidIn: paidInSchema.optional(),
});

const currencySchema = z.object({
  code: field,
  symbol: field,
  name: field,
});

const debtorSchema = z.object({
  title: field,
  debtorStatus: z.boolean().optional(),
  icon: field.optional(),
  type: field.optional(),
  color: field.optional(),
});

const debtSchema = z.object({
  amount,
  description: field,
  debtor: z.object({title: field}),
  date: isoDate,
  // Free text in older files; folded into the two types the app knows (B7, M18).
  type: field.transform(normalizeDebtType),
  createdAt: timestamp.optional(),
  updatedAt: timestamp.optional(),
  // v6. Omitted when the debt touched no account (every debt before 3.0).
  account: field.optional(),
  // v6 (D-M). On a let-go settlement row: a handle inside this file ('s1'…) that its expense or
  // money in also carries, so a restore links them again. Omitted on every other debt.
  settlement: field.optional(),
});

/** A balance or a gap: may be negative (a card), within the amount bound either way. */
const signedAmount = z.number({error: 'must be a number'}).min(-MAX_AMOUNT).max(MAX_AMOUNT);

/** v6: money moved between two accounts, each named. As the transfer service: at least one money unit. */
const transferSchema = z.object({
  fromAccount: field,
  toAccount: field,
  amount: positiveAmount.refine(value => toMoneyUnits(value) > 0, {error: 'must be more than 0'}),
  date: calendarDay,
  note: field,
  createdAt: timestamp.optional(),
  updatedAt: timestamp.optional(),
  // P9: the rule that made it (an SIP), as for expenses.
  recurring: field.optional(),
});

/** v6: an account's balance on a day, as the user read it. */
const checkpointSchema = z.object({
  account: field,
  balance: signedAmount,
  date: calendarDay,
  gap: signedAmount,
  kind: z.enum(['revaluation', 'adjustment'], {error: "must be 'revaluation' or 'adjustment'"}),
  note: field,
  createdAt: timestamp.optional(),
  updatedAt: timestamp.optional(),
});

/**
 * v6 (P9): something that repeats. `ref` is the rule's handle inside this file:
 * the entries it made name it (`recurring`). Accounts and the category by name,
 * like every other row; the next occurrence by its index from `startDate`.
 */
/** The highest occurrence index a rule in a file may be at. */
const MAX_RULE_INDEX = 100_000;

const recurringRuleSchema = z
  .object({
    ref: field,
    target: z.enum(RULE_TARGETS, {error: "must be 'expense', 'income' or 'transfer'"}),
    title: field,
    category: z.object({name: field}).optional(),
    account: field,
    toAccount: field.optional(),
    amount: positiveAmount.refine(value => toMoneyUnits(value) > 0, {error: 'must be more than 0'}).nullable(),
    cadence: z.enum(CADENCES, {error: 'must be a cadence'}),
    interval: z.number({error: 'must be a number'}).int().min(1).max(MAX_INTERVAL),
    startDate: calendarDay,
    endDate: calendarDay.nullable(),
    // Past this, a typo or a hand-edited file (a daily rule 270 years on): its next day could not be worked out.
    nextIndex: z.number({error: 'must be a number'}).int().nonnegative().max(MAX_RULE_INDEX),
    remindDaysBefore: z.number({error: 'must be a number'}).int().min(0).max(30).nullable(),
    active: z.boolean(),
    createdAt: timestamp.optional(),
    updatedAt: timestamp.optional(),
  })
  .refine(rule => rule.endDate === null || rule.endDate >= rule.startDate, {
    error: 'must not end before it starts',
    path: ['endDate'],
  });

/** v8: a whole number of anything, a minute of the day, a length of time, weekdays as bits. */
const whole = z.number({error: 'must be a number'}).int().nonnegative();
const minuteOfDay = whole.max(1439, {error: 'must be a minute of the day'});
const someMinutes = whole.max(MAX_MINUTES);
const weekdays = whole.max(127, {error: 'must be weekdays'});
const longText = z.string({error: 'must be text'}).max(MAX_NOTE, {error: `must be at most ${MAX_NOTE} characters`});
const bound = z.enum(BOUNDS, {error: "must be 'atLeast' or 'atMost'"});
const yearMonth = field.regex(/^\d{4}-(0[1-9]|1[0-2])$/, {error: 'must be YYYY-MM'});
const times = {createdAt: timestamp.optional(), updatedAt: timestamp.optional()};
const categoryName = z.object({name: field}).optional();

/** v7: something to do. `ref` ('t1'…) names it inside this file, for its time entries. */
const taskSchema = z.object({
  ref: field,
  title: field,
  note: field,
  category: z.object({name: field}).optional(),
  plannedDay: calendarDay.optional(),
  // When it was ticked off; omitted while it is open.
  doneAt: timestamp.optional(),
  sortOrder: z.number({error: 'must be a number'}).int().nonnegative(),
  createdAt: timestamp.optional(),
  updatedAt: timestamp.optional(),
  // v8. Each omitted when it was not said.
  startMinute: minuteOfDay.optional(),
  minutes: someMinutes.optional(),
  repeatEvery: whole.min(1).max(MAX_INTERVAL).optional(),
  repeatUnit: z.enum(REPEAT_UNITS, {error: "must be 'day', 'week', 'month' or 'year'"}).optional(),
  repeatDays: weekdays.optional(),
  // The `ref` of the task it is a step of.
  parent: field.optional(),
  remindMinutes: someMinutes.optional(),
  starred: z.boolean().optional(),
});

/** v7: a stretch of time. `ref` ('e1'…) names it inside this file, for the expenses paid during it. */
const timeEntrySchema = z
  .object({
    ref: field,
    task: field.optional(),
    title: field,
    category: z.object({name: field}).optional(),
    startAt: timestamp,
    // Null: the timer was running when the backup was made.
    endAt: timestamp.nullable(),
    createdAt: timestamp.optional(),
    updatedAt: timestamp.optional(),
  })
  .refine(entry => entry.endAt === null || entry.endAt > entry.startAt, {
    error: 'must end after it starts',
    path: ['endAt'],
  });

/** v8: a line of the weekly schedule. `ref` ('b1'…) names it inside this file, for the days it was corrected on. */
const blockRuleSchema = z.object({
  ref: field,
  title: field,
  category: categoryName,
  color: field,
  days: weekdays,
  startMinute: minuteOfDay,
  endMinute: minuteOfDay,
  fromDay: calendarDay,
  untilDay: calendarDay.optional(),
  ...times,
});

/** v8: what a block really was on one day. */
const blockSchema = z
  .object({
    rule: field.optional(),
    title: field,
    category: categoryName,
    color: field,
    day: calendarDay,
    startAt: timestamp,
    endAt: timestamp,
    skipped: z.boolean(),
    ...times,
  })
  .refine(block => block.endAt > block.startAt, {error: 'must end after it starts', path: ['endAt']});

/** v8: a habit. `ref` ('h1'…) names it inside this file, for its days and the goals about it. */
const habitSchema = z.object({
  ref: field,
  title: field,
  question: field,
  note: longText,
  kind: z.enum(HABIT_KINDS, {error: "must be 'yesNo' or 'number'"}),
  unit: field,
  target: amount,
  targetKind: bound,
  times: whole.min(1).max(MAX_HABIT_DAYS),
  perDays: whole.min(1).max(MAX_HABIT_DAYS),
  category: categoryName,
  icon: field.optional(),
  color: field,
  reminderMinute: minuteOfDay.optional(),
  reminderDays: weekdays,
  timerBy: z.enum(TIMER_LINKS, {error: "must be 'none', 'title' or 'category'"}),
  timerTitle: field,
  timerMinutes: someMinutes,
  takesMinutes: someMinutes,
  archivedAt: timestamp.optional(),
  sortOrder: whole,
  ...times,
});

/** v8: a habit on one day. */
const habitEntrySchema = z.object({
  habit: field,
  day: calendarDay,
  state: z.enum(HABIT_STATES, {error: "must be 'done', 'missed' or 'skipped'"}),
  value: amount,
  source: z.enum(HABIT_SOURCES, {error: "must be 'hand', 'timer' or 'import'"}),
  note: longText,
  ...times,
});

/** v8: so many minutes a week. */
const timeGoalSchema = z.object({
  title: field,
  category: categoryName,
  kind: bound,
  minutes: someMinutes,
  ...times,
});

/** v8: a change to make in a month. */
const monthGoalSchema = z.object({
  month: yearMonth,
  kind: z.enum(GOAL_KINDS, {error: "must be 'money', 'count', 'time', 'habit', 'screen' or 'words'"}),
  direction: bound,
  title: field,
  category: categoryName,
  habit: field.optional(),
  target: amount,
  baseline: amount,
  doneAt: timestamp.optional(),
  sortOrder: whole,
  ...times,
});

/** v8: the user's own words about a month. */
const monthReviewSchema = z.object({
  month: yearMonth,
  wentWell: longText,
  toChange: longText,
  finishedAt: timestamp.optional(),
  ...times,
});

/** "27120-28230,…": seconds from the day's start (domain/screenTime). */
const stretches = z
  .string()
  .max(200_000)
  .regex(/^(\d+-\d+(,\d+-\d+)*)?$/, 'must be stretches in seconds');

/** v10: a day of the phone's use. A phone has a few hundred apps at most, and a day so many moments of use. */
const screenDaySchema = z.object({
  day: isoDay,
  ms: whole,
  unlocks: whole,
  spans: stretches,
  // v12: when each app was in front. Older files, and days kept before, say only how long.
  apps: z.array(z.object({app: field, name: field, ms: whole, opens: whole, spans: stretches.optional()})).max(5_000),
  ...times,
});

/** v11: an entry of the diary. */
const diaryEntrySchema = z.object({
  day: isoDay,
  minute: z.number().int().min(0).max(1439).optional(),
  title: field,
  body: z.string().max(MAX_DIARY, {error: `must be at most ${MAX_DIARY} characters`}),
  isList: z.boolean(),
  color: z.enum(DIARY_COLORS),
  labels: z.array(field).max(MAX_LABELS),
  // Their files are beside the JSON, not in it (docs/BACKUP_FORMAT.md, "The diary's pictures").
  photos: z.array(photoSchema).max(MAX_PHOTOS),
  pinned: z.boolean(),
  archivedAt: timestamp.optional(),
  ...times,
});

/** v13: what the user said an app is for. */
const appKindSchema = z.object({app: field, kind: z.enum(APP_KINDS), ...times});

const budgetSchema = z.object({
  amount,
  month: budgetMonth,
  budgetType: field,
  /** Present on per-category budgets (budgetType 'category'); the overall budget has none. */
  category: z.object({name: field}).optional(),
});

const exportDataSchema = z.object({
  // A tuple with a rest element, not min(1): the type then says users[0] exists (M20).
  users: z.tuple([userSchema], userSchema),
  categories: z.array(categorySchema),
  expenses: z.array(expenseSchema),
  currencies: z.array(currencySchema),
  debtors: z.array(debtorSchema),
  debts: z.array(debtSchema),
  budgets: z.array(budgetSchema).default([]),
  // v5. Older files have neither; the planner always creates the default account.
  accounts: z.array(accountSchema).default([]),
  incomes: z.array(incomeSchema).default([]),
  // v6. Older files have neither.
  transfers: z.array(transferSchema).default([]),
  checkpoints: z.array(checkpointSchema).default([]),
  // v6 (P9). Older files have none.
  recurring: z.array(recurringRuleSchema).default([]),
  // v7 (Spent). Older files have neither.
  tasks: z.array(taskSchema).default([]),
  timeEntries: z.array(timeEntrySchema).default([]),
  // v8 (Spent, stages 2 to 4). Older files have none of them.
  blockRules: z.array(blockRuleSchema).default([]),
  blocks: z.array(blockSchema).default([]),
  habits: z.array(habitSchema).default([]),
  habitEntries: z.array(habitEntrySchema).default([]),
  timeGoals: z.array(timeGoalSchema).default([]),
  monthGoals: z.array(monthGoalSchema).default([]),
  monthReviews: z.array(monthReviewSchema).default([]),
  // v10. Older files have none.
  screenDays: z.array(screenDaySchema).default([]),
  // v11. Older files have none.
  diaryEntries: z.array(diaryEntrySchema).default([]),
  // v13. Older files have none.
  appKinds: z.array(appKindSchema).default([]),
});

/**
 * The v6 envelope: CLOSED since 3.0.0 (launch item A-02). 3.0.0's reader is this plain `z.object`,
 * which drops a field it does not know without a word, so a field added, removed or renamed in any
 * schema above is a new format: bump CURRENT_EXPORT_VERSION to 7 (3.0.0 then refuses the file with
 * its "newer version" message) and freeze a new copy. __tests__/contract/v6FormatFrozen.test.ts
 * holds every field here to the frozen 3.0.0 reader's.
 * @internal test
 */
export const exportEnvelopeSchema = z.object({
  key: z.string(),
  version: z.number().optional(),
  data: exportDataSchema,
});

export type ExportData = z.infer<typeof exportDataSchema>;
type ExportEnvelope = z.infer<typeof exportEnvelopeSchema>;

interface ValidationResult {
  success: boolean;
  data?: ExportEnvelope;
  error?: string;
  /** Path of the first issue, e.g. ['data', 'expenses', '4711', 'amount']. */
  issuePath?: string[];
}

/**
 * Validates the structure of an import file before processing.
 * Returns a typed result to avoid exceptions during import.
 */
export const validateExportEnvelope = (json: unknown): ValidationResult => {
  const result = exportEnvelopeSchema.safeParse(json);
  if (result.success) {
    return {success: true, data: result.data};
  }

  const firstIssue = result.error.issues[0];
  const path = firstIssue?.path ?? [];
  // `users` is a tuple (M20), so an empty list reports "row 1 … expected object".
  if (path[0] === 'data' && path[1] === 'users' && path[2] === 0 && firstIssue?.code === 'invalid_type') {
    return {
      success: false,
      error: 'This backup has no user profile, so it cannot be restored.',
      issuePath: path.map(String),
    };
  }
  const message = firstIssue?.message || 'Unknown validation error';
  return {
    success: false,
    error: describeIssuePath(path, message),
    issuePath: path.map(String),
  };
};

/**
 * `data.expenses.4711.amount` → `expenses row 4712, amount: …` — the row
 * number is what a person counting in the file or the app can use.
 */
const describeIssuePath = (path: ReadonlyArray<PropertyKey>, message: string): string => {
  const [root, table, index, ...rest] = path.map(String);
  if (root === 'data' && table && index !== undefined && /^\d+$/.test(index)) {
    const column = rest.join('.');
    return `${table} row ${Number(index) + 1}${column ? `, ${column}` : ''}: ${message}`;
  }
  const joined = path.map(String).join('.');
  return joined ? `Invalid field "${joined}": ${message}` : message;
};
