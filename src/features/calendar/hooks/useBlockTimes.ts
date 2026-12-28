import {useMemo} from 'react';
import {useTranslation} from 'react-i18next';
import {MINUTE_MS} from '../../../domain/time';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';

interface Times {
  startMinute: number;
  endMinute: number;
}

const A_DAY = 1440;

/** How long a block of the schedule is by the clock; an end at or before its start is on the next day. */
const minutesOf = ({startMinute, endMinute}: Times): number =>
  endMinute - startMinute + (endMinute <= startMinute ? A_DAY : 0);

const clockAt = (minute: number): string => formatDisplayDate(new Date(2026, 0, 5, 0, minute), 'time');

/** A block of the schedule in words: "09:00 – 18:00", "9 h", and whether it ends the next day. */
export const useBlockTimes = () => {
  const {t} = useTranslation();
  const formatDuration = useFormatDuration();
  return useMemo(() => {
    const lengthOf = (times: Times): string => formatDuration(minutesOf(times) * MINUTE_MS);
    return {
      timesOf: ({startMinute, endMinute}: Times): string =>
        t('time.fromTo', {from: clockAt(startMinute), to: clockAt(endMinute)}),
      lengthOf,
      lastsOf: (times: Times): string =>
        t(times.endMinute <= times.startMinute ? 'schedule.lastsOvernight' : 'schedule.lasts', {
          length: lengthOf(times),
        }),
    };
  }, [t, formatDuration]);
};
