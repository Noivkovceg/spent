import {useCallback} from 'react';
import {SheetManager} from 'react-native-actions-sheet';
import {useTranslation} from 'react-i18next';
import {minuteOf} from '../../../domain/dayLayout';
import type {CalendarDay} from '../../../domain/calendarDay';
import {HOUR_MS, MINUTE_MS, daySpan} from '../../../domain/time';
import type {IsoDay} from '../../../domain/types';
import type {IconName} from '../../../ui/atoms/IconRegistry';
import {formatDisplayDate} from '../../../platform/dateFormat';
import {navigate} from '../../../platform/navigationUtils';

/** Which side of the comparison was tapped; null while there is only one. */
export type TappedSide = 'plan' | 'real' | null;

/** A quarter of an hour ago can still be planned for: the tap means "now". */
const JUST_NOW = 15 * MINUTE_MS;

interface Choice {
  name: string;
  label: string;
  icon: IconName;
  onPress: () => void;
}

/** The hour from `moment`, cut short by now and by the next thing that was timed. */
const freeHourFrom = (moment: number, day: CalendarDay | null): number =>
  Math.min(
    moment + HOUR_MS,
    Date.now(),
    ...(day?.done ?? []).map(thing => thing.start).filter(start => start > moment),
  );

/** What a day can be given, in words: what was done, a task, a time block, words. Resolves once chosen or closed. */
export const useAddMenu = (day: IsoDay) => {
  const {t} = useTranslation();
  return useCallback(
    async (at: {moment: number; side: TappedSide; picture: CalendarDay | null} | null): Promise<void> => {
      const now = Date.now();
      const {start, end} = daySpan(day);
      const did = at ? at.moment < now && at.side !== 'plan' : start <= now;
      const plan = at ? at.moment > now - JUST_NOW || at.side === 'plan' : end > now;
      const startMinute = at ? minuteOf(at.moment) : undefined;
      const choices: Array<Choice | false> = [
        did && {
          name: 'did',
          label: t('schedule.addDone'),
          icon: 'clock',
          onPress: () =>
            navigate(
              'TimeEntryScreen',
              at ? {day, startAt: at.moment, endAt: freeHourFrom(at.moment, at.picture)} : {day},
            ),
        },
        plan && {
          name: 'plan',
          label: t('schedule.addTask'),
          icon: 'list-checks',
          onPress: () => navigate('TaskScreen', {plannedDay: day, startMinute}),
        },
        {
          name: 'block',
          label: t('schedule.addBlock'),
          icon: 'layers',
          onPress: () => navigate('BlockScreen', {day, startMinute}),
        },
        {
          name: 'diary',
          label: t('diary.write'),
          icon: 'notebook-pen',
          onPress: () => navigate('DiaryEntryScreen', {day, minute: startMinute}),
        },
      ];
      await SheetManager.show('row-actions-sheet', {
        payload: {
          title: at ? formatDisplayDate(new Date(at.moment), 'time') : formatDisplayDate(day, 'weekdayDayMonth'),
          extraActions: choices.filter(choice => choice !== false),
        },
      });
    },
    [day, t],
  );
};
