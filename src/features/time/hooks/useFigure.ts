import {useCallback, useMemo, useState} from 'react';
import {getFigureRows} from '../../../data/services/reviewService';
import {syncScreenTime} from '../../../data/services/screenTimeService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {
  figureApps,
  figureDays,
  figureOver,
  figureRows,
  figureWeekdays,
  longestEntries,
  topDays,
  type Figure,
} from '../../../domain/figures';
import {toDayKey} from '../../../domain/dates';
import {daysOf, periodHas} from '../../../domain/period';
import {detailPeriods} from '../../../domain/timeDetail';
import type {ReportLength} from '../../../domain/timeReport';
import {readWhen} from '../../../domain/when';
import {logRejection} from '../../../platform/errorLog';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {usePreference} from '../../../ui/hooks/usePreference';

const TABLES: readonly WatchedTable[] = [
  'expenses',
  'refunds',
  'incomes',
  'time_entries',
  'habits',
  'habit_entries',
  'screen_days',
];

/** One figure of Stats over the last weeks or months, and one of those looked at closely. */
export const useFigure = (figure: Figure, opening: {length: ReportLength; back: number; when?: string}) => {
  const userId = useAppSelector(selectUserId);
  const today = useToday();
  const weekOffset = weekStartOffset(usePreference(weekStartPreference));
  const monthStartDay = useMonthStartDay();
  const [length, setLength] = useState<ReportLength>(opening.length);
  const [back, setBack] = useState(opening.back);
  const periods = useMemo(
    () => detailPeriods(length, back, today, {weekOffset, monthStartDay}),
    [length, back, today, weekOffset, monthStartDay],
  );
  /** The period looked at, by its first day; the last one until another bar is tapped. */
  const [pickedStart, pick] = useState<string | null>(null);
  const load = useCallback(async () => {
    const [first] = periods;
    const last = periods[periods.length - 1];
    if (!userId || !first || !last) {
      return null;
    }
    // Not waited for: what is known shows at once, and the watch reads again when more is saved.
    logRejection(syncScreenTime(userId));
    const start = toDayKey(first.before.start) as typeof first.period.start; // toDayKey's shape is YYYY-MM-DD
    return {rows: await getFigureRows(userId, {start, next: last.period.next}), now: Date.now()};
  }, [userId, periods]);
  const read = useFreshRead(load, TABLES);
  const shown = useMemo(() => {
    const picked = periods.find(({period}) => period.start === pickedStart) ?? periods[periods.length - 1];
    if (!read || !picked) {
      return null;
    }
    const {now} = read;
    const rows = figureRows(read.rows, readWhen(opening.when));
    const {period} = picked;
    const days = daysOf(period);
    const before = daysOf({
      start: toDayKey(picked.before.start) as typeof period.start, // toDayKey's shape is YYYY-MM-DD
      next: toDayKey(picked.before.end) as typeof period.start,
    });
    const own = figureDays(figure, rows, days, today, now);
    return {
      period,
      /** Whether it is the week or month going on now, and how many of them ago it was. */
      back: back + periods.length - 1 - periods.indexOf(picked),
      bars: periods.map(one => ({period: one.period, value: figureOver(figure, rows, daysOf(one.period), today, now)})),
      value: figureOver(figure, rows, days, today, now),
      before: figureOver(figure, rows, before, today, now),
      days: own,
      weekdays: figureWeekdays(figure, own),
      top: topDays(figure, own),
      entries: figure === 'longest' ? longestEntries(rows.entries, days, now) : [],
      apps: figure === 'phone' ? figureApps(rows, days) : [],
      incomes: figure === 'received' ? rows.incomes.filter(({date}) => periodHas(period, date)) : [],
    };
  }, [read, periods, pickedStart, figure, opening.when, today, back]);
  const chooseLength = useCallback((next: ReportLength) => {
    setLength(next);
    setBack(0);
    pick(null);
  }, []);
  return {length, chooseLength, shown, pick, weekOffset, monthStartDay};
};
