import {useMemo} from 'react';
import {blockReport, type BlockTotal} from '../../../domain/blockReport';
import type {Period} from '../../../domain/period';
import {useCalendarRows} from './useCalendarRows';

/** What each time block came to over `period`, the longest first; null until it is read. */
export const useBlocksReport = (period: Period): readonly BlockTotal[] | null => {
  // To the day after the period: its last night ends there.
  const rows = useCalendarRows(period.start, period.next);
  return useMemo(() => (rows ? blockReport(rows, period, Date.now()) : null), [rows, period]);
};
