import {useCallback} from 'react';
import {monthIndexOfKey, yearOfKey} from '../../domain/period';
import {monthKeyNow} from '../../pro/monthStart';

/** Goes to the month it is now, with a page's own way to a month (useMonthView's `select`). */
export const useThisMonth = (select: (monthIndex: number, year: number) => void) =>
  useCallback(() => {
    // Read at the press: "this month" moves at midnight.
    const key = monthKeyNow();
    select(monthIndexOfKey(key), yearOfKey(key));
  }, [select]);
