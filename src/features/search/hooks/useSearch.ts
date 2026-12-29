import {useCallback, useMemo, useRef, useState} from 'react';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getSearchRecords} from '../../../data/services/searchService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {shiftIsoDay} from '../../../domain/dates';
import {periodFor, periodKeyOf, shiftPeriodKey} from '../../../domain/period';
import {findIn, indexRecords, oftenWritten, partIn, type SearchRecord} from '../../../domain/search';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {appendErrorLog} from '../../../platform/errorLog';
import {useFreshWhileFocused, useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {useTimeCategories} from '../../../ui/hooks/useTimeCategories';

const TABLES: readonly WatchedTable[] = [
  'expenses',
  'refunds',
  'incomes',
  'time_entries',
  'tasks',
  'block_rules',
  'blocks',
  'diary_entries',
  'habits',
  'habit_entries',
];

/** How far back the titles offered to search for are looked up, and how many are offered. */
const OFTEN_DAYS = 90;
const OFTEN = 8;

/** What the months are called, in full and in short; each is asked for once, however many records it has. */
const monthNamer = () => {
  const known = new Map<string, readonly string[]>();
  return (day: string): readonly string[] => {
    const month = periodKeyOf(day);
    const names = known.get(month) ?? [formatDisplayDate(day, 'monthYearLong'), formatDisplayDate(day, 'monthShort')];
    known.set(month, names);
    return names;
  };
};

/** What is typed, and everything that holds it. */
export const useSearch = () => {
  const userId = useAppSelector(selectUserId);
  const categoryOf = useTimeCategories();
  const today = useToday();
  const monthStartDay = useMonthStartDay();
  const [query, setQuery] = useState('');
  const [records, setRecords] = useState<readonly SearchRecord[] | null>(null);
  const request = useRef(0);
  const read = useCallback(() => {
    if (!userId) {
      return;
    }
    const mine = ++request.current;
    getSearchRecords(userId)
      .then(found => {
        if (mine === request.current) {
          setRecords(found);
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [userId]);
  useFreshWhileFocused(read, TABLES);

  const index = useMemo(
    () => indexRecords(records ?? [], id => categoryOf(id)?.name, monthNamer()),
    [records, categoryOf],
  );
  const groups = useMemo(() => {
    const month = periodKeyOf(today, monthStartDay);
    const thisMonth = periodFor(month, monthStartDay);
    const lastMonth = periodFor(shiftPeriodKey(month, -1), monthStartDay);
    return findIn(index, query).map(group => ({
      ...group,
      thisMonth: partIn(group, thisMonth),
      lastMonth: partIn(group, lastMonth),
    }));
  }, [index, query, today, monthStartDay]);
  const often = useMemo(() => oftenWritten(records ?? [], shiftIsoDay(today, -OFTEN_DAYS), OFTEN), [records, today]);

  return {query, setQuery, ready: records !== null, groups, often, categoryOf};
};
