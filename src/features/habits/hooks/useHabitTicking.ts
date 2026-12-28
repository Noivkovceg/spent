import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';
import {SheetManager} from 'react-native-actions-sheet';
import {clearHabitEntry, putBackHabitEntry, setHabitEntry} from '../../../data/services/habitService';
import {tickHabit} from '../../../data/services/habitTick';
import type {HabitData, HabitEntryData, HabitState} from '../../../domain/habits';
import type {IsoDay} from '../../../domain/types';
import {logRejection} from '../../../platform/errorLog';
import {useUndo} from '../../../ui/context/UndoContext';
import {useReportFailure} from '../../../ui/hooks/useReportFailure';
import {useHabitWords} from './useHabitWords';

/** What the user says of a day: how it went, or null to take back what was said. */
export type DaySaid = {state: HabitState; value: number; note: string} | null;

/** Ticking a habit's days, each change with its undo. A failure is told, never swallowed. */
export const useHabitTicking = () => {
  const {t} = useTranslation();
  const {offer} = useUndo();
  const {amount} = useHabitWords();
  const reportFailure = useReportFailure('habits.saveFailed');

  const change = useCallback(
    async (habit: Pick<HabitData, 'id'>, day: IsoDay, message: string, write: () => Promise<HabitEntryData | null>) => {
      try {
        const was = await write();
        offer({
          message,
          undoLabel: t('common.undo'),
          announce: message,
          undo: () => putBackHabitEntry(habit.id, day, was),
          onFailed: reportFailure,
        });
      } catch (error) {
        await reportFailure(error);
      }
    },
    [offer, reportFailure, t],
  );

  /** Says how a day went: the day's sheet. */
  const say = useCallback(
    (habit: HabitData, day: IsoDay, was: HabitEntryData | undefined, said: DaySaid) => {
      const {title} = habit;
      const message =
        said === null
          ? t('habits.saidNothing', {title})
          : said.state === 'skipped'
            ? t('habits.saidSkipped', {title})
            : said.state === 'missed'
              ? t('habits.saidMissed', {title})
              : habit.kind === 'number'
                ? t('habits.saidAmount', {title, amount: amount(said.value, habit.unit)})
                : t('habits.saidDone', {title});
      return change(habit, day, message, async () => {
        if (said === null) {
          await clearHabitEntry(habit.id, day);
        } else {
          await setHabitEntry(habit.id, day, said);
        }
        return was ?? null;
      });
    },
    [amount, change, t],
  );

  /** A long press, and a tap on a number: everything that can be said of a day. */
  const openDay = useCallback(
    (habit: HabitData, day: IsoDay, entry: HabitEntryData | undefined) => {
      logRejection(
        SheetManager.show('habit-day-sheet', {
          payload: {habit, day, entry, onSay: said => logRejection(say(habit, day, entry, said))},
        }),
      );
    },
    [say],
  );

  /** A tap: done, or not done after all. A number has to be asked for. */
  const tap = useCallback(
    (habit: HabitData, day: IsoDay, entry: HabitEntryData | undefined) => {
      if (habit.kind === 'number') {
        openDay(habit, day, entry);
        return;
      }
      const done = entry?.state !== 'done';
      const {title} = habit;
      logRejection(
        change(habit, day, done ? t('habits.saidDone', {title}) : t('habits.saidNotDone', {title}), () =>
          tickHabit(habit.id, day, done),
        ),
      );
    },
    [change, openDay, t],
  );

  return {tap, openDay};
};
