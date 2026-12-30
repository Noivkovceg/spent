import {useCallback, useEffect, useMemo, useState} from 'react';
import {reportPeriod, weeksBack, type ReportLength} from '../../../domain/timeReport';
import type {IsoDay} from '../../../domain/types';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {usePreference} from '../../../ui/hooks/usePreference';

/**
 * The week or month a page of Stats is about. `back` counts periods before the current one. `asked` opens
 * the week of a day: another object each time it is asked for, so the same week can be asked for again.
 */
export const useReportPeriod = (asked?: {week: IsoDay}) => {
  const today = useToday();
  const weekOffset = weekStartOffset(usePreference(weekStartPreference));
  const monthStartDay = useMonthStartDay();
  const [length, setLength] = useState<ReportLength>('week');
  const backTo = (day: IsoDay): number => weeksBack(day, today, weekOffset);
  const [back, setBack] = useState(() => (asked ? backTo(asked.week) : 0));
  useEffect(() => {
    if (asked) {
      setLength('week');
      setBack(backTo(asked.week));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each time it is asked, not again at midnight
  }, [asked]);
  const period = useMemo(
    () => reportPeriod(length, back, today, {weekOffset, monthStartDay}),
    [length, back, today, weekOffset, monthStartDay],
  );
  /** The whole one before it, where a report compares average days and not totals. */
  const before = useMemo(
    () => reportPeriod(length, back + 1, today, {weekOffset, monthStartDay}).period,
    [length, back, today, weekOffset, monthStartDay],
  );
  const chooseLength = useCallback((next: ReportLength) => {
    setLength(next);
    setBack(0);
  }, []);
  const shift = useCallback((delta: -1 | 1) => setBack(current => Math.max(0, current - delta)), []);
  return {today, length, chooseLength, back, shift, period, before, weekOffset, monthStartDay};
};
