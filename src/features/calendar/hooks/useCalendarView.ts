import {useCallback, useEffect, useMemo, useState} from 'react';
import {useRoute, type RouteProp} from '@react-navigation/native';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {useTranslation} from 'react-i18next';
import {formatDate, parseDate, shiftIsoDay} from '../../../domain/dates';
import {lastDayOf, periodFor, periodHas, periodKeyOf, shiftPeriodKey, type Period} from '../../../domain/period';
import {weekOf} from '../../../domain/timeReport';
import type {IsoDay} from '../../../domain/types';
import type {TabParamList} from '../../../navigation/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {weekStartOffset, weekStartPreference} from '../../../platform/weekStart';
import {useToday} from '../../../ui/hooks/useFreshWhileFocused';
import {monthTitleOf} from '../../../ui/hooks/useMonthView';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {usePreference} from '../../../ui/hooks/usePreference';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';

export type CalendarSpan = 'day' | 'week' | 'month';

/** Which days the calendar shows, and the ways to other ones: a step, a date picked, back to today. */
export const useCalendarView = () => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const today = useToday();
  const params = useRoute<RouteProp<TabParamList, 'CalendarScreen'>>().params;
  const [span, setSpan] = useState<CalendarSpan>('day');
  // Null is today, whichever day that is: the page follows it over midnight.
  const [picked, setPicked] = useState<IsoDay | null>(params?.day ?? null);
  const day = picked ?? today;
  const weekStart = usePreference(weekStartPreference);
  const monthStartDay = useMonthStartDay();

  const openDay = useCallback(
    (next: IsoDay) => {
      setPicked(next === today ? null : next);
      setSpan('day');
    },
    [today],
  );
  // Another page asked for a day (a day of the monthly review, say): `params` is new each time it does.
  useEffect(() => {
    if (params?.day) {
      openDay(params.day);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each time it is asked, not again at midnight
  }, [params]);

  const week = useMemo(() => weekOf(day, weekStartOffset(weekStart)), [day, weekStart]);
  const monthKey = periodKeyOf(day, monthStartDay);
  const month = useMemo(() => periodFor(monthKey, monthStartDay), [monthKey, monthStartDay]);
  const period: Period = useMemo(
    () => (span === 'week' ? week : span === 'month' ? month : {start: day, next: shiftIsoDay(day, 1)}),
    [span, week, month, day],
  );

  const step = useCallback(
    (delta: -1 | 1) => {
      if (span === 'month') {
        const next = periodFor(shiftPeriodKey(monthKey, delta), monthStartDay);
        setPicked(periodHas(next, today) ? null : next.start);
        return;
      }
      const next = shiftIsoDay(day, span === 'week' ? 7 * delta : delta);
      setPicked(next === today ? null : next);
    },
    [span, monthKey, monthStartDay, day, today],
  );
  const goToday = useCallback(() => setPicked(null), []);

  const pickDate = useCallback(() => {
    DateTimePickerAndroid.open({
      value: parseDate(day).toDate(),
      mode: 'date',
      positiveButton: {label: t('common.ok'), textColor: colors.accent},
      negativeButton: {label: t('common.cancel'), textColor: colors.primaryText},
      onChange: (event, date) => {
        if (event.type === 'set' && date) {
          const next = formatDate(date) as IsoDay; // formatDate's default shape is YYYY-MM-DD
          setPicked(next === today ? null : next);
        }
      },
    });
  }, [day, today, t, colors]);

  const holdsToday = periodHas(period, today);
  const range = {
    from: formatDisplayDate(week.start, 'dayMonth'),
    to: formatDisplayDate(lastDayOf(week), 'dayMonth'),
  };
  const title =
    span === 'month'
      ? monthTitleOf(month).shown
      : span === 'week'
        ? periodHas(week, today)
          ? t('timeReport.thisWeek')
          : periodHas(week, shiftIsoDay(today, -7))
            ? t('timeReport.lastWeek')
            : periodHas(week, shiftIsoDay(today, 7))
              ? t('schedule.nextWeek')
              : t('time.fromTo', range)
        : day === today
          ? t('time.today')
          : day === shiftIsoDay(today, -1)
            ? t('time.yesterday')
            : day === shiftIsoDay(today, 1)
              ? t('tasks.tomorrow')
              : formatDisplayDate(day, 'dayMonth');

  return {span, setSpan, day, today, period, title, holdsToday, step, goToday, pickDate, openDay};
};
