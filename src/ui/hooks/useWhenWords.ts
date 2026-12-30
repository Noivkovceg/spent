import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import type {When} from '../../domain/when';
import {formatDisplayDate, getWeekdayNames} from '../../platform/dateFormat';

/** "Every Monday", "5:00 – 6:00 PM" or both: how a part of the week is said on every page of Stats. */
export const useWhenWords = (): ((when: When) => string) => {
  const {t} = useTranslation();
  return useCallback(
    ({weekday, hour}: When): string => {
      const day = weekday === null ? '' : (getWeekdayNames()[weekday] ?? '');
      if (hour === null) {
        return t('statDetail.everyDay', {day});
      }
      const clock = (value: number): string => formatDisplayDate(new Date(2026, 0, 5, value % 24), 'time');
      const hours = {from: clock(hour), to: clock(hour + 1)};
      return weekday === null ? t('time.fromTo', hours) : t('statDetail.dayAndHours', {day, ...hours});
    },
    [t],
  );
};
