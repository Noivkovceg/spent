import {habitDays} from './habitDays';
import {habitHistory} from './habitHistory';
import {monthFindings, type Finding, type ReviewRows} from './monthFindings';
import {toDayKey} from './dates';
import {dayNumberIn, periodHas, type Period} from './period';
import {keptOf, spendingOf} from './periodMath';
import {MINUTE_MS} from './time';
import {timeReport, weekOf, type ReportPeriod} from './timeReport';
import type {IsoDay} from './types';

/**
 * The week that has just ended, in three figures and at most one sentence (Spent). Each figure comes
 * from the function its own page uses: time from Stats' report, spending from the one spending rule,
 * habits from the bars on a habit's page. Pure; the words are features/review/components/WeekCard.
 */

/** Said on this many days of a new week; later it is old news. */
const SAID_FOR_DAYS = 2;

/** Whether `today` is early enough in its week to look back on the last one. `weekOffset`: 0 for Sunday. */
export const isWeekNew = (today: IsoDay, weekOffset: number): boolean =>
  dayNumberIn(weekOf(today, weekOffset), today) <= SAID_FOR_DAYS;

/** Whether `start` began this week, also when "Week starts on" was changed since and moved it by a day or two. */
export const isWeekFrom = (week: Period, start: string): boolean => Math.abs(dayNumberIn(week, start) - 1) <= 3;

export interface WeekFigure {
  value: number;
  /** How much more (less, below 0) than the week before, 0 when alike; null when that week had nothing. */
  change: number | null;
}

/** A figure is null when the week has nothing behind it. */
export interface WeekLookBack {
  ms: WeekFigure | null;
  /** Less what came back; below 0 when more came back than was spent. */
  spent: WeekFigure | null;
  /** How many times a habit was kept, all habits together. */
  kept: WeekFigure | null;
  /** What changed most from the week before, when something clearly did. */
  finding: Finding | null;
}

export interface LookBackAt {
  /** The week looked back on, as Stats' Time page has it. */
  week: ReportPeriod;
  before: Period;
  today: IsoDay;
  now: number;
  weekOffset: number;
  monthStartDay: number;
}

const spentIn = ({payments, refunds}: ReviewRows, period: Period): {spent: number; rows: number} => {
  const within = <T extends {date: string}>(rows: readonly T[]): T[] =>
    rows.filter(row => periodHas(period, toDayKey(row.date)));
  const [paid, back] = [within(payments), within(refunds)];
  return {spent: spendingOf(paid, back).spent, rows: paid.length + back.length};
};

const isChange = (finding: Finding): boolean =>
  finding.kind === 'title' ||
  finding.kind === 'category' ||
  finding.kind === 'activity' ||
  finding.kind === 'timeCategory';

/** What there is to say about the week; null when it holds nothing. */
export const weekLookBack = (rows: ReviewRows, at: LookBackAt): WeekLookBack | null => {
  const {week, before, today, now, weekOffset, monthStartDay} = at;
  const time = timeReport({entries: rows.entries, paid: []}, week, today, now);
  const money = spentIn(rows, week.period);
  const moneyBefore = spentIn(rows, before);

  const bars = rows.habits.flatMap(habit => {
    const days = habitDays(
      habit,
      rows.habitEntries.filter(entry => entry.habitId === habit.id),
      today,
    );
    return days === null
      ? []
      : habitHistory(days, false, 'week', today, {weekOffset, monthStartDay}).filter(
          ({period}) => period.start === week.period.start,
        );
  });
  const kept = bars.reduce((sum, bar) => sum + bar.figure, 0);
  const keptBefore = bars.reduce((sum, bar) => sum + (bar.before ?? 0), 0);

  const figures: Omit<WeekLookBack, 'finding'> = {
    // Under a minute reads as nothing, as on Stats.
    ms:
      time.totalMs < MINUTE_MS
        ? null
        : {
            value: time.totalMs,
            change: time.changeMs !== null && Math.abs(time.changeMs) < MINUTE_MS ? 0 : time.changeMs,
          },
    spent:
      money.rows === 0
        ? null
        : {value: money.spent, change: moneyBefore.rows === 0 ? null : keptOf(money.spent, moneyBefore.spent)},
    kept: kept === 0 ? null : {value: kept, change: keptBefore === 0 ? null : kept - keptBefore},
  };
  if (figures.ms === null && figures.spent === null && figures.kept === null) {
    return null;
  }
  const findings = monthFindings(rows, {month: week.period, before, now, weekOffset});
  return {...figures, finding: findings.find(isChange) ?? null};
};
