import {computeDailyAllowance} from '../../../src/domain/budgetMath';
import {budgetStatus, everydaySpending} from '../../../src/domain/budgetMath';

describe('computeDailyAllowance — current month (adaptive)', () => {
  it("matches the owner's example: 30k/30d, 10k spent by day 3 → 20k over 28 days", () => {
    const {allowance, budgetExhausted} = computeDailyAllowance({
      monthlyBudget: 30000,
      spentBeforeToday: 10000,
      dayOfMonth: 3,
      daysInMonth: 30,
      isCurrentMonth: true,
    });
    expect(allowance).toBeCloseTo(20000 / 28, 6); // ≈ 714.29
    expect(budgetExhausted).toBe(false);
  });

  it('day 1 with nothing spent is the plain monthly average', () => {
    const {allowance} = computeDailyAllowance({
      monthlyBudget: 30000,
      spentBeforeToday: 0,
      dayOfMonth: 1,
      daysInMonth: 30,
      isCurrentMonth: true,
    });
    expect(allowance).toBeCloseTo(1000, 6);
  });

  it('under-spending raises the later daily allowance', () => {
    // 10 days gone, only 5k of 30k spent → 25k over 21 remaining days.
    const {allowance} = computeDailyAllowance({
      monthlyBudget: 30000,
      spentBeforeToday: 5000,
      dayOfMonth: 10,
      daysInMonth: 30,
      isCurrentMonth: true,
    });
    expect(allowance).toBeCloseTo(25000 / 21, 6); // ≈ 1190 > 1000
  });

  it('last day of the month gets everything that is left', () => {
    const {allowance} = computeDailyAllowance({
      monthlyBudget: 30000,
      spentBeforeToday: 28000,
      dayOfMonth: 30,
      daysInMonth: 30,
      isCurrentMonth: true,
    });
    expect(allowance).toBeCloseTo(2000, 6);
  });

  it('clamps to zero when the month is overspent — never negative', () => {
    const {allowance, budgetExhausted} = computeDailyAllowance({
      monthlyBudget: 30000,
      spentBeforeToday: 35000,
      dayOfMonth: 20,
      daysInMonth: 30,
      isCurrentMonth: true,
    });
    expect(allowance).toBe(0);
    expect(budgetExhausted).toBe(true);
  });

  it('flags exhausted when spend exactly equals the budget', () => {
    const {allowance, budgetExhausted} = computeDailyAllowance({
      monthlyBudget: 30000,
      spentBeforeToday: 30000,
      dayOfMonth: 15,
      daysInMonth: 30,
      isCurrentMonth: true,
    });
    expect(allowance).toBe(0);
    expect(budgetExhausted).toBe(true);
  });
});

describe('computeDailyAllowance — other months (static, back-compat)', () => {
  it('keeps the historical behaviour: budget / daysInMonth, spend ignored', () => {
    const {allowance, budgetExhausted} = computeDailyAllowance({
      monthlyBudget: 30000,
      spentBeforeToday: 999999,
      dayOfMonth: 12,
      daysInMonth: 30,
      isCurrentMonth: false,
    });
    expect(allowance).toBeCloseTo(1000, 6);
    expect(budgetExhausted).toBe(false);
  });
});

describe('computeDailyAllowance — degenerate inputs never crash or go negative', () => {
  it('zero budget', () => {
    const result = computeDailyAllowance({
      monthlyBudget: 0,
      spentBeforeToday: 100,
      dayOfMonth: 5,
      daysInMonth: 30,
      isCurrentMonth: true,
    });
    expect(result.allowance).toBe(0);
    expect(result.budgetExhausted).toBe(true);
  });

  it('zero daysInMonth', () => {
    const result = computeDailyAllowance({
      monthlyBudget: 30000,
      spentBeforeToday: 0,
      dayOfMonth: 1,
      daysInMonth: 0,
      isCurrentMonth: true,
    });
    expect(result.allowance).toBe(0);
  });

  it('dayOfMonth beyond daysInMonth still divides by at least one day', () => {
    const {allowance} = computeDailyAllowance({
      monthlyBudget: 30000,
      spentBeforeToday: 0,
      dayOfMonth: 31,
      daysInMonth: 30,
      isCurrentMonth: true,
    });
    expect(allowance).toBeCloseTo(30000, 6);
    expect(Number.isFinite(allowance)).toBe(true);
  });
});

describe('budgetStatus (Home and Reports, one rule, exact units)', () => {
  const base = {dayOfMonth: 10, daysInMonth: 30, isCurrentMonth: true};

  it('under budget: what is left, the percent, the bar and today’s allowance', () => {
    const s = budgetStatus({...base, budget: 3000, spent: 900, spentToday: 100});
    expect(s).toMatchObject({amount: 3000, exceeded: false, left: 2100, over: 0, percent: 30, fill: 30});
    // (3000 − 800 spent before today) over the 21 days from the 10th, less today's 100.
    expect(s.dailyBudget).toBeCloseTo(2200 / 21, 9);
    expect(s.dailyLeft).toBeCloseTo(2200 / 21 - 100, 4);
  });

  it('over budget: how far over, the bar full, the percent capped at 999', () => {
    expect(budgetStatus({...base, budget: 100, spent: 1500, spentToday: 0})).toMatchObject({
      exceeded: true,
      left: 0,
      over: 1400,
      fill: 100,
      percent: 999,
      dailyBudget: 0,
    });
  });

  it('adds money exactly: 0.1 + 0.2 of spending against a 0.3 budget is not over', () => {
    expect(budgetStatus({...base, budget: 0.3, spent: 0.1 + 0.2, spentToday: 0})).toMatchObject({
      exceeded: false,
      left: 0,
    });
  });
});

// UX revamp v2: recurring expenses still to come are not free to spend (Pro).
describe('bills still due', () => {
  const base = {budget: 75_000, spent: 22_676, spentToday: 0, dayOfMonth: 7, daysInMonth: 30, isCurrentMonth: true};

  it('without bills nothing changes: free is what is left, and the daily figure is left over the days', () => {
    const status = budgetStatus(base);
    expect(status).toMatchObject({left: 52_324, billsStillDue: 0, free: 52_324, billsFill: 0});
    expect(Math.round(status.dailyBudget)).toBe(2180);
  });

  it('bills come off before what is left is spread over the days', () => {
    const status = budgetStatus({...base, billsStillDue: 34_859});
    expect(status).toMatchObject({left: 52_324, billsStillDue: 34_859, free: 17_465});
    expect(Math.round(status.dailyBudget)).toBe(728);
    // The bar: 30% spent, then the bills' share of the budget.
    expect(Math.round(status.fill)).toBe(30);
    expect(Math.round(status.billsFill)).toBe(46);
  });

  it('bills larger than what is left leave nothing free, never a negative figure', () => {
    const status = budgetStatus({...base, billsStillDue: 60_000});
    expect(status.free).toBe(0);
    expect(status.dailyBudget).toBe(0);
    expect(status.fill + status.billsFill).toBeLessThanOrEqual(100);
  });

  it('another month ignores them: the past keeps its plain average', () => {
    const status = budgetStatus({...base, isCurrentMonth: false, billsStillDue: 34_859});
    expect(status).toMatchObject({billsStillDue: 0, free: 52_324, billsFill: 0});
    expect(status.dailyBudget).toBe(2500);
  });
});

describe('the everyday part of a month, the only one with a pace', () => {
  let next = 0;
  const pay = (title: string, amount: number, day: number, recurringId: string | null = null) => ({
    id: `e${++next}`,
    title,
    amount,
    date: `2026-12-${String(day).padStart(2, '0')}T12:00:00`,
    recurringId,
  });
  const of = (
    expenses: ReturnType<typeof pay>[],
    refunds: Parameters<typeof everydaySpending>[1] = [],
    today = '2026-12-14',
  ) => everydaySpending(expenses, refunds, 3000, today);

  it('leaves out what a rule makes, and large payments made once or twice', () => {
    const small = [pay('Taxi to the market', 25, 2), pay('Lunch', 34, 2), pay('Taxi to the market', 30, 5)];
    expect(of([...small, pay('Rent', 900, 2), pay('Phone repair', 150, 6), pay('Gym', 60, 3, 'rule')])).toEqual({
      spent: 89,
      days: 2,
    });
  });

  it('a large one made again and again is everyday: the weekly shop', () => {
    const shop = [pay('Groceries', 200, 1), pay('groceries ', 210, 7)];
    expect(of(shop)).toEqual({spent: 0, days: 0});
    expect(of([...shop, pay('Groceries', 190, 13)])).toEqual({spent: 600, days: 3});
  });

  it('what came back of it comes off, and what came back of the rest does not', () => {
    const lunch = pay('Lunch', 40, 3);
    const sofa = pay('Sofa', 1200, 4);
    const refunds = [
      {expenseId: lunch.id, amount: 15},
      {expenseId: sofa.id, amount: 1200},
      {expenseId: 'of another month', amount: 500},
    ];
    expect(of([lunch, sofa], refunds)).toEqual({spent: 25, days: 1});
  });

  it('a payment dated ahead has not set the pace', () => {
    expect(of([pay('Lunch', 40, 14), pay('Lunch', 40, 15)])).toEqual({spent: 40, days: 1});
  });
});

describe('the pace of a month', () => {
  /** 14 days into December, a budget of 3000. */
  const paceIn = (over: Partial<Parameters<typeof budgetStatus>[0]> = {}) =>
    budgetStatus({
      budget: 3000,
      spent: 2300,
      spentToday: 0,
      dayOfMonth: 14,
      daysInMonth: 31,
      isCurrentMonth: true,
      everyday: {spent: 1400, days: 12},
      ...over,
    }).pace;

  it('is what is spent and the everyday part going on, not the rent once more', () => {
    // 2300 and 100 a day for 17 days.
    expect(paceIn()).toBe(4000);
    expect(paceIn({billsStillDue: 700})).toBe(4700);
  });

  it('is a round figure', () => {
    expect(paceIn({spent: 3537})).toBe(5200);
    expect(paceIn({budget: 900, spent: 700, everyday: {spent: 290, days: 9}})).toBe(1050);
    expect(paceIn({budget: 9, spent: 7, everyday: {spent: 7, days: 9}})).toBe(16);
  });

  it('is told only when it leads clearly over the budget', () => {
    expect(paceIn({spent: 1449})).toBeNull();
    expect(paceIn({spent: 1450})).toBe(3200);
    expect(paceIn({budget: 5000})).toBeNull();
  });

  it('with the budget used up it is told only when much is still to come', () => {
    expect(paceIn({spent: 3400})).toBe(5100);
    expect(paceIn({spent: 3400, everyday: {spent: 130, days: 12}})).toBeNull();
  });

  it('needs five days behind it, everyday spending on three of them, and days to come', () => {
    expect(paceIn({dayOfMonth: 5})).toBeNull();
    expect(paceIn({dayOfMonth: 6})).not.toBeNull();
    expect(paceIn({everyday: {spent: 1400, days: 2}})).toBeNull();
    expect(paceIn({dayOfMonth: 31, billsStillDue: 2000})).toBeNull();
  });

  it('is of the month under way only, and of one with a budget', () => {
    expect(paceIn({isCurrentMonth: false})).toBeNull();
    expect(paceIn({everyday: null})).toBeNull();
    expect(paceIn({budget: 0})).toBeNull();
  });
});
