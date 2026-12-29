import {useCallback, useEffect, useRef, useState} from 'react';
import {AppState} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {createDiaryEntry, updateDiaryEntry, type DiaryFields} from '../../../data/services/diaryService';
import {bodyOf, isBlank, itemsOf, listToText, textToList, type DiaryEntry} from '../../../domain/diary';
import {logRejection} from '../../../platform/errorLog';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useAppSelector} from '../../../store/hooks';
import {useReportSaveFailure} from '../../../ui/hooks/useReportFailure';
import {useEntryActions} from './useEntryActions';

type Draft = Required<DiaryFields>;

/** How long after the last key an entry is written down. */
const REST_MS = 600;

const FIELDS = ['day', 'minute', 'title', 'body', 'isList', 'color', 'labels', 'photos', 'pinned'] as const;

/** What of the entry differs from what was last written; null for nothing. */
const changesBetween = (was: Draft, now: Draft): Partial<Draft> | null => {
  const changed = FIELDS.filter(field => was[field] !== now[field]);
  return changed.length === 0 ? null : Object.fromEntries(changed.map(field => [field, now[field]]));
};

/** A list as it is kept: without the lines nothing was written on. */
const kept = (draft: Draft): Draft =>
  draft.isList ? {...draft, body: bodyOf(itemsOf(draft.body).filter(({text}) => text !== ''))} : draft;

/**
 * An entry being written. There is no Save: it is written down a moment after the last key, and at
 * once when the page or the app is left. A new one exists from its first word or photo; one left with nothing
 * in it is deleted, and Undo brings back what it said.
 */
export const useDiaryEditor = (entry: DiaryEntry | null, opening: Pick<Draft, 'day' | 'minute' | 'isList'>) => {
  const userId = useAppSelector(selectUserId);
  const navigation = useNavigation();
  const reportFailure = useReportSaveFailure('diary.saveFailed');
  const {remove} = useEntryActions(true);
  const [draft, setDraft] = useState<Draft>(() => {
    if (!entry) {
      return {...opening, title: '', body: '', color: '', labels: [], photos: [], pinned: false};
    }
    const {day, minute, title, body, isList, color, labels, photos, pinned} = entry;
    return {day, minute, title, body, isList, color, labels, photos, pinned};
  });
  const [saved, setSaved] = useState(false);
  const latest = useRef(draft);
  /** What the database holds, and under which id; both null until the first word is written down. */
  const stored = useRef<Draft | null>(entry ? draft : null);
  const id = useRef<string | null>(entry?.id ?? null);
  const createdAt = useRef(entry?.createdAt ?? 0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const writing = useRef<Promise<void>>(Promise.resolve());
  /** Deleted or put away from its own menu: nothing more is written. */
  const closed = useRef(false);

  const write = useCallback(async () => {
    const now = kept(latest.current);
    if (closed.current || isBlank(now)) {
      return;
    }
    try {
      if (id.current === null) {
        id.current = await createDiaryEntry(userId, now);
        createdAt.current = Date.now();
      } else {
        const changes = changesBetween(stored.current ?? now, now);
        if (!changes) {
          return;
        }
        await updateDiaryEntry(id.current, changes);
      }
      stored.current = now;
      setSaved(true);
    } catch (error) {
      await reportFailure(error);
    }
  }, [reportFailure, userId]);

  /** Writes what is there now, after whatever is being written. */
  const flush = useCallback((): Promise<void> => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    writing.current = writing.current.then(write);
    return writing.current;
  }, [write]);

  const change = useCallback(
    (patch: Partial<Draft>) => {
      latest.current = {...latest.current, ...patch};
      setDraft(latest.current);
      if (timer.current) {
        clearTimeout(timer.current);
      }
      timer.current = setTimeout(() => logRejection(flush()), REST_MS);
    },
    [flush],
  );

  const toggleList = useCallback(() => {
    const {isList, body} = kept(latest.current);
    change({isList: !isList, body: isList ? listToText(body) : textToList(body)});
  }, [change]);

  /** The entry as it is stored: null while there is nothing to keep. */
  const asEntry = useCallback((): DiaryEntry | null => {
    const now = stored.current;
    return id.current === null || !now
      ? null
      : {
          ...now,
          id: id.current,
          userId,
          labels: [...now.labels],
          archivedAt: entry?.archivedAt ?? null,
          createdAt: createdAt.current,
          updatedAt: Date.now(),
        };
  }, [entry?.archivedAt, userId]);

  const leave = useCallback(async () => {
    await flush();
    const was = asEntry();
    if (was && !closed.current && isBlank(kept(latest.current))) {
      closed.current = true;
      remove(was);
    }
  }, [asEntry, flush, remove]);

  useEffect(() => {
    const listeners = [
      navigation.addListener('blur', () => logRejection(flush())),
      navigation.addListener('beforeRemove', () => logRejection(leave())),
    ];
    const app = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        logRejection(flush());
      }
    });
    return () => {
      listeners.forEach(stop => stop());
      app.remove();
    };
  }, [flush, leave, navigation]);

  /** Gives the stored entry to `act` once everything typed is in it; a blank one has nothing to act on. */
  const withEntry = useCallback(
    async (act: (entry: DiaryEntry) => void) => {
      await flush();
      const now = asEntry();
      if (now) {
        act(now);
      }
    },
    [asEntry, flush],
  );
  /** The photos as they are this moment, whatever was drawn last. */
  const photosNow = useCallback(() => latest.current.photos, []);
  const close = useCallback(() => {
    closed.current = true;
  }, []);

  return {draft, change, toggleList, saved, withEntry, photosNow, close};
};
