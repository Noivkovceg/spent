import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import type {CalendarDay} from '../../../domain/calendarDay';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {useFormatAmount} from '../../../ui/hooks/useFormatAmount';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';

/** A day's tasks still to do. */
export const openTasksOf = ({plans, untimed}: CalendarDay): number =>
  untimed.filter(task => task.doneAt === null).length +
  plans.filter(plan => plan.kind === 'task' && plan.task.doneAt === null).length;

/** A small picture of a day, in words: what a screen reader says for it. */
export const useDaySpoken = () => {
  const {t} = useTranslation();
  const formatDuration = useFormatDuration();
  const formatAmount = useFormatAmount();
  return useCallback(
    (picture: CalendarDay): string => {
      const open = openTasksOf(picture);
      return [
        formatDisplayDate(picture.day, 'weekdayLong'),
        t('schedule.timedSpoken', {length: formatDuration(picture.timedMs)}),
        t('time.spentDuring', {amount: formatAmount(picture.spent)}),
        ...(open > 0 ? [t('schedule.toDo', {count: open})] : []),
        ...(picture.diary.length > 0 ? [t('schedule.written', {count: picture.diary.length})] : []),
      ].join(', ');
    },
    [t, formatDuration, formatAmount],
  );
};
