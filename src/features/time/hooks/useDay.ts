import {useCallback, useMemo, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getBlockRules, getBlocks} from '../../../data/services/blockService';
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
import {placeBlocks} from '../../../domain/blocks';
import {daySpan, type Span, type TaskData, type TimeEntryData} from '../../../domain/time';
import {netSpent} from '../../../domain/periodMath';
import {shiftIsoDay, todayIsoDay} from '../../../domain/dates';
import type {IsoDay} from '../../../domain/types';
import {appendErrorLog} from '../../../platform/errorLog';
import {markTimeToInteractive} from '../../../platform/startupMarker';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';
import {useNotDeleted} from '../../../ui/hooks/useNotDeleted';

const TABLES: readonly WatchedTable[] = ['time_entries', 'tasks', 'expenses', 'refunds', 'block_rules', 'blocks'];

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
  /** The time blocks of the day (work, sleep): time accounted for without a timer. */
  blocks: readonly Span[];
}

const readDay = async (userId: string, day: IsoDay): Promise<DayData> => {
  const [entries, tasks, expenses, refunds, recent, rules, blocks] = await Promise.all([
    getEntriesIn(userId, daySpan(day)),
    getTasks(userId, daySpan(todayIsoDay()).start),
    getAllExpensesByDate(userId, day),
    getRefundRowsByDate(userId, day),
    getRecentTitles(userId, RECENT),
    getBlockRules(userId),
    // The night before reaches into the day.
    getBlocks(userId, shiftIsoDay(day, -1), day),
  ]);
  const spentDuring = new Map<string, number>();
  for (const paid of await getExpensesOfEntries(entries.map(entry => entry.id))) {
    spentDuring.set(paid.entryId, netSpent([{amount: spentDuring.get(paid.entryId) ?? 0}, paid], []));
  }
  return {
    day,
    entries,
    tasks,
    spentDuring,
    spent: netSpent(expenses, refunds),
    recent,
    blocks: placeBlocks(rules, blocks, [day]),
  };
};

const NO_DAYS: ReadonlyMap<IsoDay, DayData> = new Map();
const NO_ENTRIES: readonly TimeEntryData[] = [];
const NO_TASKS: readonly TaskData[] = [];

/**
 * One day as the Today screen shows it, read again after every change; null until the first read. The
 * days beside it are read as well, once it shows, so that a swipe to one finds it there.
 */
export const useDay = (day: IsoDay): DayData | null => {
  const userId = useAppSelector(selectUserId);
  const [days, setDays] = useState(NO_DAYS);
  const request = useRef(0);
  const read = useCallback(() => {
    if (!userId) {
      return;
    }
    const mine = ++request.current;
    const readAll = async () => {
      const found = await readDay(userId, day);
      if (mine !== request.current) {
        return;
      }
      // What was read of the others may be old by now.
      setDays(new Map([[day, found]]));
      markTimeToInteractive();
      for (const beside of [shiftIsoDay(day, -1), shiftIsoDay(day, 1)]) {
        if (beside > todayIsoDay()) {
          continue;
        }
        const next = await readDay(userId, beside);
        if (mine !== request.current) {
          return;
        }
        setDays(was => new Map([...was, [beside, next]]));
      }
    };
    readAll().catch((error: unknown) => appendErrorLog(error, false));
  }, [userId, day]);
  useFreshWhileFocused(read, TABLES);
  // Another day's figures are never shown under this day's name while it loads.
  const data = days.get(day) ?? null;
  const entries = useNotDeleted(data?.entries ?? NO_ENTRIES);
  const tasks = useNotDeleted(data?.tasks ?? NO_TASKS);
  return useMemo(() => data && {...data, entries, tasks}, [data, entries, tasks]);
};
