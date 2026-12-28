import {useCallback, useEffect, useMemo, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {SheetManager} from 'react-native-actions-sheet';
import {useAppSelector} from '../../store/hooks';
import {selectUserId} from '../../store/slices/userIdSlice';
import {getEntriesIn, getTimeEntryById} from '../../data/services/timeService';
import {daySpan, entryAt, type TimeEntryData} from '../../domain/time';
import {parseDate, toDayKey, todayIsoDay} from '../../domain/dates';
import type {IsoDay} from '../../domain/types';
import {appendErrorLog} from '../../platform/errorLog';

/** What was picked, and the day it was picked for: it means nothing once the date is another day. */
interface Choice {
  day: string;
  entryId: string | null;
}

/**
 * The expense form's "During" row: what the user was doing when they paid. A new expense dated today
 * takes the timer going on at its time, and so does one whose time was picked; any other starts with nothing. The row is there only when the
 * day has time to choose from, so a user who times nothing never sees it.
 *
 * @param editing The expense being edited; absent when adding one.
 * @param date The form's date and time.
 * @param timeSaid The time was picked by hand. A day gone by keeps the time it is now until then, which says nothing.
 */
export const useDuringEntry = (
  editing: {id: string; date: string; timeEntryId?: string | null} | undefined,
  date: string,
  timeSaid = false,
) => {
  const {t} = useTranslation();
  const userId = useAppSelector(selectUserId);
  const day = toDayKey(date) as IsoDay; // toDayKey gives YYYY-MM-DD
  const [found, setFound] = useState<{day: string; entries: readonly TimeEntryData[]}>({day: '', entries: []});
  const [own, setOwn] = useState<TimeEntryData | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);

  useEffect(() => {
    if (!userId) {
      return undefined;
    }
    let live = true;
    getEntriesIn(userId, daySpan(day))
      .then(entries => {
        if (live) {
          setFound({day, entries});
        }
      })
      // Without the list the row stays hidden and the expense keeps the entry it has.
      .catch((error: unknown) => appendErrorLog(error, false));
    return () => {
      live = false;
    };
  }, [userId, day]);

  // The entry an edited expense has may lie on another day: it is read by itself, to be named.
  const ownId = editing?.timeEntryId ?? null;
  useEffect(() => {
    if (ownId === null) {
      return undefined;
    }
    let live = true;
    getTimeEntryById(ownId)
      .then(entry => {
        if (live) {
          setOwn(entry);
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
    return () => {
      live = false;
    };
  }, [ownId]);

  const entries = useMemo(() => (found.day === day ? found.entries : []), [found, day]);
  const picked = choice?.day === day ? choice : null;
  const moved = editing !== undefined && toDayKey(editing.date) !== day;
  const automatic = editing
    ? // Moved to another day, it no longer belongs to what was going on that day.
      moved
      ? null
      : own
    : day === todayIsoDay() || timeSaid
      ? entryAt(entries, parseDate(date).valueOf())
      : null;
  const selected = picked ? (entries.find(entry => entry.id === picked.entryId) ?? null) : automatic;

  const selectedId = selected?.id ?? null;
  const pick = useCallback(() => {
    void SheetManager.show('during-picker-sheet', {
      payload: {entries, selectedId, onSelect: entryId => setChoice({day, entryId})},
    });
  }, [entries, selectedId, day]);

  return {
    shown: entries.length > 0 || selected !== null,
    /** The row's words: the entry's name, or that there is none. */
    value: selected ? selected.title || t('time.noName') : t('time.duringNothing'),
    pick,
    /** What the save passes on: undefined leaves the entry an expense has, or lets the service find it. */
    chosen: picked ? picked.entryId : moved && ownId !== null ? null : undefined,
  };
};
