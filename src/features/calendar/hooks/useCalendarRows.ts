import {useCallback, useMemo, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getBlockRules, getBlocks} from '../../../data/services/blockService';
import {getDiaryIn} from '../../../data/services/diaryService';
import {getAllExpensesByMonth} from '../../../data/services/expenseService';
import {getRefundRowsByMonth} from '../../../data/services/refundService';
import {getTasksPlanned} from '../../../data/services/taskService';
import {getEntriesIn} from '../../../data/services/timeService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import type {CalendarRows} from '../../../domain/calendarDay';
import {shiftIsoDay} from '../../../domain/dates';
import {rangePeriod} from '../../../domain/period';
import {daySpan} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import {appendErrorLog} from '../../../platform/errorLog';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';
import {useNotDeleted} from '../../../ui/hooks/useNotDeleted';

const TABLES: readonly WatchedTable[] = [
  'block_rules',
  'blocks',
  'time_entries',
  'tasks',
  'expenses',
  'refunds',
  'diary_entries',
];

const NO_ENTRIES: CalendarRows['entries'] = [];
const NO_TASKS: CalendarRows['tasks'] = [];

const readRows = async (userId: string, from: IsoDay, to: IsoDay): Promise<CalendarRows> => {
  const period = rangePeriod(from, to);
  const [rules, blocks, entries, tasks, expenses, refunds, diary] = await Promise.all([
    getBlockRules(userId),
    getBlocks(userId, from, to),
    getEntriesIn(userId, {start: daySpan(from).start, end: daySpan(to).end}),
    getTasksPlanned(userId, from, to),
    getAllExpensesByMonth(userId, period),
    getRefundRowsByMonth(userId, period),
    getDiaryIn(userId, from, to),
  ]);
  return {rules, blocks, entries, tasks, expenses, refunds, diary};
};

/**
 * What the calendar shows of the days `from` to `to`, read again after every change; null until it is
 * read. `ahead` more days are read on both sides, so that a step to the next one is there at once.
 */
export const useCalendarRows = (from: IsoDay, to: IsoDay, ahead = 0): CalendarRows | null => {
  const userId = useAppSelector(selectUserId);
  const [data, setData] = useState<{rows: CalendarRows; from: IsoDay; to: IsoDay} | null>(null);
  const request = useRef(0);
  const read = useCallback(() => {
    if (!userId) {
      return;
    }
    const mine = ++request.current;
    const [first, last] = [shiftIsoDay(from, -ahead), shiftIsoDay(to, ahead)];
    readRows(userId, first, last)
      .then(rows => {
        if (mine === request.current) {
          setData({rows, from: first, to: last});
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId, from, to, ahead]);
  useFreshWhileFocused(read, TABLES);
  // Never the figures of other days under these days' name.
  const rows = data && data.from <= from && data.to >= to ? data.rows : null;
  const entries = useNotDeleted(rows?.entries ?? NO_ENTRIES);
  const tasks = useNotDeleted(rows?.tasks ?? NO_TASKS);
  return useMemo(() => rows && {...rows, entries, tasks}, [rows, entries, tasks]);
};
