import {useCallback, useMemo, useRef, useState} from 'react';
import {getEntriesOfHabit, getHabitById} from '../../../data/services/habitService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {habitDays, type HabitDays} from '../../../domain/habitDays';
import {habitScores} from '../../../domain/habitScore';
import {bestStreaks, currentStreak, habitStreaks, type Streak} from '../../../domain/habitStreaks';
import type {HabitData, HabitEntryData} from '../../../domain/habits';
import type {IsoDay} from '../../../domain/types';
import {appendErrorLog} from '../../../platform/errorLog';
import type {RecordState} from '../../../ui/hooks/useRecord';
import {useFreshWhileFocused, useToday} from '../../../ui/hooks/useFreshWhileFocused';

const TABLES: readonly WatchedTable[] = ['habits', 'habit_entries'];

/** How far back the strength is compared. */
const MONTH_AGO = 30;
const STREAKS_SHOWN = 5;

/** A habit with all its days and what they add up to. */
export interface HabitPage {
  habit: HabitData;
  today: IsoDay;
  /** What was said, by day. */
  said: ReadonlyMap<IsoDay, HabitEntryData>;
  /** Null until something was said of it. */
  days: HabitDays | null;
  /** One a day from `days.first` on, 0 to 1. */
  scores: readonly number[];
  strength: number;
  /** A month ago; null when the habit is younger. */
  strengthBefore: number | null;
  best: readonly Streak[];
  current: Streak | null;
  /** On how many days it was done, and for a number how much there was in all. */
  timesDone: number;
  amount: number;
  /** The days something was written about, the latest first. */
  notes: readonly HabitEntryData[];
}

const pageOf = (habit: HabitData, entries: readonly HabitEntryData[], today: IsoDay): HabitPage => {
  const days = habitDays(habit, entries, today);
  const scores = days ? habitScores(habit, days) : [];
  const done = entries.filter(entry => entry.state === 'done');
  return {
    habit,
    today,
    said: new Map(entries.map(entry => [entry.day, entry])),
    days,
    scores,
    strength: scores[scores.length - 1] ?? 0,
    strengthBefore: scores[scores.length - 1 - MONTH_AGO] ?? null,
    best: days ? bestStreaks(habitStreaks(days), STREAKS_SHOWN) : [],
    current: days ? currentStreak(days, today) : null,
    timesDone: done.length,
    amount: done.reduce((sum, entry) => sum + entry.value, 0),
    notes: entries.filter(entry => entry.note !== '').reverse(),
  };
};

/** A habit's page, read again after every change. `missing` once it is gone. */
export const useHabitPage = (habitId: string): RecordState<HabitPage> => {
  const today = useToday();
  const [read, setRead] = useState<RecordState<{habit: HabitData; entries: HabitEntryData[]}>>({status: 'loading'});
  const request = useRef(0);
  const load = useCallback(() => {
    const mine = ++request.current;
    Promise.all([getHabitById(habitId), getEntriesOfHabit(habitId)])
      .then(([habit, entries]) => {
        if (mine === request.current) {
          setRead(habit === null ? {status: 'missing'} : {status: 'ready', record: {habit, entries}});
        }
      })
      .catch((error: unknown) => {
        appendErrorLog(error, false);
        if (mine === request.current) {
          // What is on screen stays: a failed second read is no reason to take it away.
          setRead(current => (current.status === 'ready' ? current : {status: 'failed'}));
        }
      });
  }, [habitId]);
  useFreshWhileFocused(load, TABLES);
  return useMemo(
    () =>
      read.status === 'ready' ? {status: 'ready', record: pageOf(read.record.habit, read.record.entries, today)} : read,
    [read, today],
  );
};
