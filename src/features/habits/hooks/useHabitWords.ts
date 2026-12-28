import {useMemo} from 'react';
import {useTranslation} from 'react-i18next';
import type {HabitData, HabitEntryData} from '../../../domain/habits';
import type {DayMark} from '../../../domain/habitDays';
import type {IsoDay} from '../../../domain/types';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {formatNumber} from '../../../platform/numberFormat';

/** What a habit asks for and how a day went, in words. */
export const useHabitWords = () => {
  const {t} = useTranslation();
  return useMemo(() => {
    /** "20 pages", or the bare number when no unit was given. */
    const amount = (figure: number, unit: string): string =>
      unit ? t('habits.amount', {number: formatNumber(figure), unit}) : formatNumber(figure);

    /** "3 times a week", "Every 2 days", "At least 20 pages a day". */
    const rhythm = (
      habit: Pick<HabitData, 'kind' | 'times' | 'perDays' | 'target' | 'targetKind' | 'unit'>,
    ): string => {
      const {times, perDays} = habit;
      const month = perDays === 30 || perDays === 31;
      if (habit.kind === 'number') {
        const least = habit.targetKind === 'atLeast';
        const words = {amount: amount(habit.target, habit.unit), count: perDays};
        if (perDays === 1) {
          return least ? t('habits.atLeastADay', words) : t('habits.atMostADay', words);
        }
        if (perDays === 7) {
          return least ? t('habits.atLeastAWeek', words) : t('habits.atMostAWeek', words);
        }
        if (month) {
          return least ? t('habits.atLeastAMonth', words) : t('habits.atMostAMonth', words);
        }
        return least ? t('habits.atLeastInDays', words) : t('habits.atMostInDays', words);
      }
      if (times >= perDays) {
        return t('habits.everyDay');
      }
      if (perDays === 7) {
        return t('habits.timesAWeek', {count: times});
      }
      if (month) {
        return t('habits.timesAMonth', {count: times});
      }
      return times === 1
        ? t('habits.everyDays', {count: perDays})
        : t('habits.timesInDays', {times: formatNumber(times), days: formatNumber(perDays)});
    };

    /** How a day went, for a screen reader and the strips. */
    const markWords = (
      habit: Pick<HabitData, 'kind' | 'unit'>,
      mark: DayMark,
      entry: Pick<HabitEntryData, 'state' | 'value'> | undefined,
    ): string => {
      if (habit.kind === 'number' && entry?.state === 'done') {
        return amount(entry.value, habit.unit);
      }
      switch (mark) {
        case 'done':
          return t('habits.done');
        case 'between':
          return t('habits.between');
        case 'skipped':
          return t('habits.skipped');
        case 'missed':
          return t('habits.missed');
        default:
          return t('habits.notSaid');
      }
    };

    const dayName = (day: IsoDay, today: IsoDay): string =>
      day === today ? t('time.today') : formatDisplayDate(day, 'weekdayDayMonth');

    return {amount, rhythm, markWords, dayName};
  }, [t]);
};
