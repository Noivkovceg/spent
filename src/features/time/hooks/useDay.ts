import {useCallback, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getAllExpensesByDate} from '../../../data/services/expenseService';
import {getRefundRowsByDate} from '../../../data/services/refundService';
import {getTasks} from '../../../data/services/taskService';
import {
  getEntriesIn,
  getExpensesOfEntries,
  getRecentTitles,
  type RecentTitle,
} from '../../../data/services/timeService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {daySpan, type TaskData, type TimeEntryData} from '../../../domain/time';
import {netSpent} from '../../../domain/periodMath';
import {todayIsoDay} from '../../../domain/dates';
import type {IsoDay} from '../../../domain/types';
import {appendErrorLog} from '../../../platform/errorLog';
import {markTimeToInteractive} from '../../../platform/startupMarker';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';

const TABLES: readonly WatchedTable[] = ['time_entries', 'tasks', 'expenses', 'refunds'];

/** How many of the last things done are offered to start again. */
const RECENT = 6;

export interface DayData {
  day: IsoDay;
  /** The day's stretches of time, oldest first; the running one included. */
  entries: readonly TimeEntryData[];
  /** Open tasks, and those ticked off today. */
  tasks: readonly TaskData[];
  /** What was spent during each entry, by its id. */
  spentDuring: ReadonlyMap<string, number>;
  /** The day's spending, less what came back. */
  spent: number;
  recent: readonly RecentTitle[];
}

const readDay = async (userId: string, day: IsoDay): Promise<DayData> => {
  const [entries, tasks, expenses, refunds, recent] = await Promise.all([
    getEntriesIn(userId, daySpan(day)),
    getTasks(userId, daySpan(todayIsoDay()).start),
    getAllExpensesByDate(userId, day),
    getRefundRowsByDate(userId, day),
    getRecentTitles(userId, RECENT),
  ]);
  const spentDuring = new Map<string, number>();
  for (const paid of await getExpensesOfEntries(entries.map(entry => entry.id))) {
    spentDuring.set(paid.entryId, netSpent([{amount: spentDuring.get(paid.entryId) ?? 0}, paid], []));
  }
  return {day, entries, tasks, spentDuring, spent: netSpent(expenses, refunds), recent};
};

/** One day as the Today screen shows it, read again after every change; null until the first read. */
export const useDay = (day: IsoDay): DayData | null => {
  const userId = useAppSelector(selectUserId);
  const [data, setData] = useState<DayData | null>(null);
  const request = useRef(0);
  const read = useCallback(() => {
    if (!userId) {
      return;
    }
    const mine = ++request.current;
    readDay(userId, day)
      .then(found => {
        if (mine === request.current) {
          setData(found);
          markTimeToInteractive();
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId, day]);
  useFreshWhileFocused(read, TABLES);
  // Another day's figures are never shown under this day's name while it loads.
  return data?.day === day ? data : null;
};
