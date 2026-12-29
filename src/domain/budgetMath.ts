import type {BudgetMonthKey} from './types';
import {keptOf, netSpent, splitForAllowance} from './periodMath';
import {toDayKey} from './dates';
import {fromMoneyUnits, toMoneyUnits} from './money';
import {titleKey} from './titleKey';
/**
 * Daily-budget maths, shared by HomeScreen, ReportsScreen and ExpenseEntry —
 * previously three divergent inline copies of `budget / daysInMonth`.
 *
 * The per-day figure is ADAPTIVE for the current month: what is actually left
 * of the monthly budget, spread over the days that remain (including today).
 *
 *   30k budget over 30 days                 → day 1:  (30k − 0)  / 30 = 1000/day
 *   spend 10k on day 2                      → day 3:  (30k − 10k) / 28 ≈  714/day
 *
 * Past (and future) months have no "remaining days", so they keep the plain
 * monthly average — which also means historical screens render exactly as
 * they did before this existed.
 */

interface DailyAllowanceInput {
  monthlyBudget: number;
  /** Spend in this month EXCLUDING the reference day itself. */
  spentBeforeToday: number;
  /** 1-based day of month the allowance is computed for. */
  dayOfMonth: number;
  daysInMonth: number;
  /** False → static monthly average (historical months). */
  isCurrentMonth: boolean;
  /**
   * Recurring expenses still to come this month (Pro; 0 otherwise). They are
   * already promised, so they come off what is left before it is spread over
   * the days: rent due on the 1st is not money to spend this week.
   */
  billsStillDue?: number;
}

interface DailyAllowance {
  /** Per-day figure to display. Never negative. */
  allowance: number;
  /** The month's budget is already fully spent before the reference day. */
  budgetExhausted: boolean;
}

/** @internal Used by `budgetStatus`; tests pin its adaptive and static cases. */
export const computeDailyAllowance = ({
  monthlyBudget,
  spentBeforeToday,
  dayOfMonth,
  daysInMonth,
  isCurrentMonth,
  billsStillDue = 0,
}: DailyAllowanceInput): DailyAllowance => {
  if (monthlyBudget <= 0 || daysInMonth <= 0) {
    return {allowance: 0, budgetExhausted: monthlyBudget <= 0};
  }

  if (!isCurrentMonth) {
    return {allowance: monthlyBudget / daysInMonth, budgetExhausted: false};
  }

  const remainingBudget = monthlyBudget - spentBeforeToday - Math.max(billsStillDue, 0);
  const remainingDays = Math.max(daysInMonth - dayOfMonth + 1, 1);

  return {
    // Clamped at 0: an overspent month shows "~0/day" and everything spent
    // today reads as "over today" — a negative daily allowance means nothing.
    allowance: Math.max(remainingBudget, 0) / remainingDays,
    budgetExhausted: remainingBudget <= 0,
  };
};

/** What a month's day-to-day payments came to by now, and on how many days there were any. */
interface EverydaySpending {
  spent: number;
  days: number;
}

/** From this share of the budget on a payment is large: a repair, a pair of shoes. */
const LARGE_SHARE = 0.05;
/** Large ones paid so often in the month are its everyday too: the weekly shop. */
const LARGE_REPEATS = 3;

/**
 * The part of a month's spending that goes on day after day, up to `today`: neither what a rule makes, nor
 * a large payment made once or twice (a rent paid by hand). Only this part has a pace. Refunds of it come off.
 */
export const everydaySpending = (
  expenses: readonly {id: string; title: string; amount: number; date: string; recurringId?: string | null}[],
  refunds: readonly {expenseId: string; amount: number}[],
  budget: number,
  today: string,
): EverydaySpending => {
  const chosen = expenses.filter(expense => !expense.recurringId && toDayKey(expense.date) <= today);
  const times = new Map<string, number>();
  for (const {title} of chosen) {
    times.set(titleKey(title), (times.get(titleKey(title)) ?? 0) + 1);
  }
  const everyday = chosen.filter(
    ({title, amount}) => amount < LARGE_SHARE * budget || (times.get(titleKey(title)) ?? 0) >= LARGE_REPEATS,
  );
  const ids = new Set(everyday.map(({id}) => id));
  return {
    spent: Math.max(
      netSpent(
        everyday,
        refunds.filter(({expenseId}) => ids.has(expenseId)),
      ),
      0,
    ),
    days: new Set(everyday.map(({date}) => toDayKey(date))).size,
  };
};

/** A few days say nothing of a month: full days behind it, and days with everyday spending among them. */
const PACE_AFTER_DAYS = 5;
const PACE_SPENDING_DAYS = 3;
/** So far past the budget, or past what is spent already, it is worth a line. */
const CLEARLY_OVER = 1.05;

/** An outlook is not to be read to the last coin: 5 237 is 5 200, 1 049 is 1 050, 86.4 is 86. */
const outlook = (value: number): number => {
  const step = 10 ** Math.max(Math.floor(Math.log10(value)) - 1, 0);
  // Under 2 000 a step of 100 would move the figure by as much as the line is about.
  const fine = value / step < 20 && step > 1 ? step / 2 : step;
  return Math.round(value / fine) * fine;
};

/**
 * Where the month ends if its everyday spending goes on as it has: what is spent, the bills still to come,
 * and that pace for the days left. Null unless it ends clearly over the budget, and, once the budget is
 * used up, clearly over what is spent already.
 */
const paceOf = (
  {spent, bills, everyday, budget}: {spent: number; bills: number; everyday: EverydaySpending; budget: number},
  dayOfMonth: number,
  daysInMonth: number,
): number | null => {
  const daysLeft = daysInMonth - dayOfMonth;
  if (dayOfMonth <= PACE_AFTER_DAYS || daysLeft < 1 || everyday.days < PACE_SPENDING_DAYS || budget <= 0) {
    return null;
  }
  const end = spent + bills + (everyday.spent / dayOfMonth) * daysLeft;
  return end >= CLEARLY_OVER * Math.max(budget, spent) ? outlook(end) : null;
};

/** How a month stands against its budget: everything Home's and Reports' budget cards show. */
interface BudgetStatus {
  /** The month's budget. */
  amount: number;
  /** Spent past the budget. */
  exceeded: boolean;
  /** What is left (≥ 0, 0 when exceeded) and how far over (≥ 0, 0 when not). Exact. */
  left: number;
  over: number;
  /** Spent as a whole percent of the budget, capped at 999 (the card's figure). */
  percent: number;
  /** The progress bar's fill, 0–100. */
  fill: number;
  /** The daily allowance (adaptive in the current month) and what is left of it today. */
  dailyBudget: number;
  dailyLeft: number;
  /** Recurring expenses still to come this month (0 without Pro, and in any month but the current one). */
  billsStillDue: number;
  /** What is left once those are paid (≥ 0). Equal to `left` when there are none. */
  free: number;
  /** The bar's lighter segment for the bills, 0–100, never past the end of the bar. */
  billsFill: number;
  /** What the month comes to at its present pace, in a round figure; null unless that is clearly over the budget. */
  pace: number | null;
}

/**
 * Home's "Free": what is left of the budget once the bills still due this
 * month are paid, never below 0. One rule for Home and the widget (WID-1).
 * `balance` is budget − spent; `bills` is ignored when below 0.
 */
export const freeOf = (balance: number, bills: number): number =>
  Math.max(fromMoneyUnits(toMoneyUnits(balance) - toMoneyUnits(Math.max(bills, 0))), 0);

/**
 * One month against its budget (audit 2026-11-08 §5): Home and Reports each
 * computed this in the component, in floats. Money is added in exact units
 * (R10); money back today is spread over the days left (splitForAllowance).
 */
export const budgetStatus = ({
  budget,
  spent,
  spentToday,
  dayOfMonth,
  daysInMonth,
  isCurrentMonth,
  billsStillDue = 0,
  everyday = null,
}: {
  budget: number;
  /** The month's spending, net of its refunds (R2). */
  spent: number;
  /** The part of it dated today. */
  spentToday: number;
  dayOfMonth: number;
  daysInMonth: number;
  isCurrentMonth: boolean;
  /** Recurring expenses still to come (Pro). Ignored outside the current month. */
  billsStillDue?: number;
  /** Its day-to-day part (everydaySpending), for the pace; without it there is none. */
  everyday?: EverydaySpending | null;
}): BudgetStatus => {
  const balance = keptOf(budget, spent);
  const split = splitForAllowance(spent, spentToday);
  const ratio = budget > 0 ? (spent / budget) * 100 : 0;
  const bills = isCurrentMonth ? Math.max(billsStillDue, 0) : 0;
  const {allowance} = computeDailyAllowance({
    monthlyBudget: budget,
    spentBeforeToday: split.spentBeforeToday,
    dayOfMonth,
    daysInMonth,
    isCurrentMonth,
    billsStillDue: bills,
  });
  const fill = Math.min(Math.max(ratio, 0), 100);
  return {
    amount: budget,
    exceeded: balance < 0,
    left: Math.max(balance, 0),
    over: Math.max(-balance, 0),
    percent: Math.min(Math.round(ratio), 999),
    fill,
    dailyBudget: allowance,
    dailyLeft: fromMoneyUnits(toMoneyUnits(allowance) - toMoneyUnits(split.spentToday)),
    billsStillDue: bills,
    free: freeOf(balance, bills),
    billsFill: budget > 0 ? Math.min((bills / budget) * 100, 100 - fill) : 0,
    pace: isCurrentMonth && everyday ? paceOf({spent, bills, everyday, budget}, dayOfMonth, daysInMonth) : null,
  };
};

// ---------------------------------------------------------------------------
// Budget row resolution — which stored row applies to a month.
//
// `month` on a budget row takes one of three forms (see budgetService):
//   '2026-07'            — that month only. An amount of 0 is a TOMBSTONE: the
//                          user removed a recurring budget for this one month.
//   'recurring:2026-07'  — July 2026 and every month after, until a later
//                          recurring row (greater start) takes over. Amount 0
//                          is a STOP marker: no budget from this month on.
//   'recurring'          — legacy, no start month; behaves like start ''.
//
// Several recurring rows with different starts may coexist, which is what
// lets "set 15k from October" keep "10k since July" for July–September
// instead of overwriting history (the pre-2.7.0 behaviour).
// ---------------------------------------------------------------------------

/** Stored-form prefix; only the parser below and budgetService's SQL `like` may use it. */
export const RECURRING_PREFIX = 'recurring:';
const LEGACY_RECURRING = 'recurring';

/**
 * A budget row's month is stored as a string (M16, v2.7.1): it is read here
 * and written by `encodeBudgetMonth`, nowhere else.
 */
export const parseBudgetMonth = (month: string): BudgetMonthKey => {
  if (month === LEGACY_RECURRING) {
    return {kind: 'recurring', start: ''};
  }
  if (month.startsWith(RECURRING_PREFIX)) {
    return {kind: 'recurring', start: month.slice(RECURRING_PREFIX.length)};
  }
  return {kind: 'month', yearMonth: month};
};

export const encodeBudgetMonth = (key: BudgetMonthKey): string => {
  if (key.kind === 'month') {
    return key.yearMonth;
  }
  return key.start ? `${RECURRING_PREFIX}${key.start}` : LEGACY_RECURRING;
};

/** Lexicographic comparison is correct only because months are zero-padded YYYY-MM. */
export const budgetAppliesTo = (key: BudgetMonthKey, yearMonth: string): boolean =>
  key.kind === 'recurring' ? key.start <= yearMonth : key.yearMonth === yearMonth;

/**
 * Picks the row in force for `yearMonth` out of rows that may or may not
 * apply to it, or null when there is no budget (including tombstones/stops).
 * Precedence: the month-specific row, then the recurring row with the
 * greatest start month that is <= yearMonth.
 */
export const resolveBudget = <T extends {amount: number; monthKey: BudgetMonthKey}>(
  rows: readonly T[],
  yearMonth: string,
): T | null => {
  let specific: T | null = null;
  let recurring: {row: T; start: string} | null = null;
  for (const row of rows) {
    const key = row.monthKey;
    if (!budgetAppliesTo(key, yearMonth)) {
      continue;
    }
    if (key.kind === 'month') {
      specific = row;
    } else if (!recurring || key.start > recurring.start) {
      recurring = {row, start: key.start};
    }
  }
  const winner = specific ?? recurring?.row ?? null;
  return winner && winner.amount > 0 ? winner : null;
};
