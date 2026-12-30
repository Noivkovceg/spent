import {useCallback, useMemo, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getTimeReportRows, type TimeReportRows} from '../../../data/services/timeReportService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {
  activitiesOf,
  detailPeriods,
  entriesOfSubject,
  perPeriod,
  timeDetail,
  type DetailSubject,
} from '../../../domain/timeDetail';
import {readWhen} from '../../../domain/when';
import type {ReportLength} from '../../../domain/timeReport';
import {appendErrorLog} from '../../../platform/errorLog';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useFreshWhileFocused, useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useNotDeleted} from '../../../ui/hooks/useNotDeleted';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';

const TABLES: readonly WatchedTable[] = ['time_entries', 'expenses'];
const NONE: TimeReportRows['entries'] = [];

/** Everything, one activity or one category over the last weeks or months, and one of those looked at closely. */
export const useTimeDetail = (
  of: DetailSubject['of'],
  key: string,
  opening: {length: ReportLength; back: number; when?: string},
) => {
  const userId = useAppSelector(selectUserId);
  const today = useToday();
  const weekStart = usePreference(weekStartPreference);
  const monthStartDay = useMonthStartDay();
  const [length, setLength] = useState<ReportLength>(opening.length);
  const [back, setBack] = useState(opening.back);
  const periods = useMemo(
    () => detailPeriods(length, back, today, {weekOffset: weekStartOffset(weekStart), monthStartDay}),
    [length, back, today, weekStart, monthStartDay],
  );
  /** The period looked at, by its first day; the last one until another bar is tapped. */
  const [pickedStart, setPickedStart] = useState<string | null>(null);

  const [read, setRead] = useState<{of: typeof periods; rows: TimeReportRows; now: number} | null>(null);
  const request = useRef(0);
  const load = useCallback(() => {
    const first = periods[0];
    const last = periods[periods.length - 1];
    if (!userId || !first || !last) {
      return;
    }
    const mine = ++request.current;
    getTimeReportRows(userId, first.before, last.window)
      .then(rows => {
        if (mine === request.current) {
          setRead({of: periods, rows, now: Date.now()});
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId, periods]);
  useFreshWhileFocused(load, TABLES);
  const kept = useNotDeleted(read?.rows.entries ?? NONE);

  const shown = useMemo(() => {
    const picked = periods.find(({period}) => period.start === pickedStart) ?? periods[periods.length - 1];
    // Another stretch's figures are never shown under this one's name while it loads.
    if (!read || read.of !== periods || !picked) {
      return null;
    }
    const entries = entriesOfSubject(kept, {of, key}, readWhen(opening.when), read.now);
    // Of everything, two things at once are one stretch of time, as in the total this opened from.
    const once = of === 'all';
    const detail = timeDetail({entries, paid: read.rows.paid}, picked, read.now, once);
    return {
      period: picked.period,
      /** How many weeks or months ago it was; 0 for the one going on now. */
      back: back + periods.length - 1 - periods.indexOf(picked),
      bars: perPeriod(entries, periods, read.now, once),
      detail,
      activities: of !== 'activity' ? activitiesOf(detail.sessions, picked.window, read.now) : [],
      /** The timer going on it now, whichever week is looked at. */
      running: entries.find(entry => entry.endAt === null) ?? null,
      now: read.now,
    };
  }, [read, kept, periods, pickedStart, of, key, back, opening.when]);

  const chooseLength = useCallback((next: ReportLength) => {
    setLength(next);
    setBack(0);
    setPickedStart(null);
  }, []);

  return {length, chooseLength, shown, pick: setPickedStart, monthStartDay};
};
