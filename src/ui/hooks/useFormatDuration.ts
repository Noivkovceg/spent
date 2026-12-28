import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {hoursAndMinutes} from '../../domain/time';

/** A length of time in words: "3 h 20 min", "45 min", "2 h", "under 1 min". */
export const useFormatDuration = () => {
  const {t} = useTranslation();
  return useCallback(
    (ms: number): string => {
      const {hours, minutes} = hoursAndMinutes(ms);
      if (hours === 0) {
        return minutes === 0 && ms > 0 ? t('time.underMinute') : t('time.minutes', {minutes});
      }
      return minutes === 0 ? t('time.hours', {hours}) : t('time.hoursMinutes', {hours, minutes});
    },
    [t],
  );
};
