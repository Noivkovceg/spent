import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {EVERY_DAY, WEEKEND, WORK_DAYS, hasWeekday, weekFrom, type WeekdayBits} from '../../../domain/weekdays';
import {getWeekdayShortNames} from '../../../platform/dateFormat';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {usePreference} from '../../../ui/hooks/usePreference';

/** "Work days", "Every day", or "Mon, Wed, Fri" in the order the user's week runs. */
export const useDaysText = (): ((days: WeekdayBits) => string) => {
  const {t} = useTranslation();
  const first = weekStartOffset(usePreference(weekStartPreference));
  return useCallback(
    days => {
      if (days === EVERY_DAY) {
        return t('schedule.everyDay');
      }
      if (days === WORK_DAYS) {
        return t('schedule.workDays');
      }
      if (days === WEEKEND) {
        return t('schedule.weekend');
      }
      const names = getWeekdayShortNames();
      return weekFrom(first)
        .filter(weekday => hasWeekday(days, weekday))
        .map(weekday => names[weekday] ?? '')
        .join(', ');
    },
    [t, first],
  );
};
