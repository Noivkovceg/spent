import {useMemo} from 'react';
import {calendarDay, type CalendarDay, type CalendarRows} from '../../../domain/calendarDay';
import {sumAmounts} from '../../../domain/money';
import {daysOf, periodHas, type Period} from '../../../domain/period';
import {MINUTE_MS} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {useNow} from '../../../ui/hooks/useNow';

/** Every day of a week or a month as the calendar shows it, and what they came to together. */
export const useCalendarDays = (
  rows: CalendarRows | null,
  period: Period,
  today: IsoDay,
): {days: readonly CalendarDay[]; timedMs: number; spent: number} | null => {
  const running = rows?.entries.some(entry => entry.endAt === null) ?? false;
  const now = useNow(running && periodHas(period, today) ? MINUTE_MS : null);
  // The clock moves nothing but a running timer: without one the days are not worked out again.
  const until = running ? now : 0;
  return useMemo(() => {
    if (!rows) {
      return null;
    }
    const days = daysOf(period).map(day => calendarDay(rows, day, until || Date.now()));
    return {
      days,
      timedMs: days.reduce((sum, day) => sum + day.timedMs, 0),
      spent: sumAmounts(days.map(day => ({amount: day.spent}))),
    };
  }, [rows, period, until]);
};
