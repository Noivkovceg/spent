import {getBudgetsByMonth} from '../../data/services/budgetService';
import {getMonthAndDaySummary} from '../../data/services/periodSummaryService';
import {getDueThrough} from '../../data/services/recurringService';
import {resolveBudget} from '../../domain/budgetMath';
import {billsInBudget} from '../../domain/commitments';
import {formatDate, isIsoDay} from '../../domain/dates';
import {lastDayOf, periodFor, periodKeyOf} from '../../domain/period';
import {capsOf} from '../../pro/features';
import {effectiveMonthStartDay} from '../../pro/monthStart';
import {getAppliedPro} from '../../pro/proGate';

/**
 * The month it is now and today, as the home-screen widgets show them: whatever month a screen shows, cut by
 * the user's month start day (P11; the 1st without Pro). Worked out from the user row given here, so a
 * widget never depends on a screen having loaded it.
 */
export const readMonthNow = async (user: {id: string; monthStartDay?: number | null}, now: Date) => {
  const caps = capsOf(getAppliedPro());
  const monthStartDay = effectiveMonthStartDay(user.monthStartDay, caps);
  const monthKey = periodKeyOf(now, monthStartDay);
  const period = periodFor(monthKey, monthStartDay);
  const todayKey = formatDate(now, 'YYYY-MM-DD');
  const [{month, day: today}, budgets] = await Promise.all([
    getMonthAndDaySummary(user.id, period, todayKey),
    getBudgetsByMonth(user.id, monthKey),
  ]);
  const overall = resolveBudget(
    budgets.filter(b => b.budgetType === 'monthly'),
    monthKey,
  );
  // Home's "Free" (WID-1): with Pro and a budget, bills still due before the month ends are
  // already promised. Read exactly as Home's useCommitments reads them.
  const billsStillDue =
    overall && caps.has('recurring') && isIsoDay(todayKey)
      ? billsInBudget(await getDueThrough(user.id, todayKey, lastDayOf(period)))
      : 0;
  return {monthStartDay, monthKey, period, todayKey, month, today, budget: overall?.amount ?? null, billsStillDue};
};
