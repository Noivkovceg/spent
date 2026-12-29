import {useCallback, useMemo} from 'react';
import {getDiary, getDiaryIn} from '../../../data/services/diaryService';
import type {DiaryEntry} from '../../../domain/diary';
import type {IsoDay} from '../../../domain/types';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {useAppSelector} from '../../../store/hooks';
import {useUndo} from '../../../ui/context/UndoContext';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';

const TABLES = ['diary_entries'] as const;

const useShown = (entries: readonly DiaryEntry[] | null): readonly DiaryEntry[] | null => {
  const {hidden} = useUndo();
  return useMemo(() => entries?.filter(({id}) => !hidden.has(id)) ?? null, [entries, hidden]);
};

/** Everything written, less what was just deleted; null until it is read. */
export const useDiary = (): readonly DiaryEntry[] | null => {
  const userId = useAppSelector(selectUserId);
  return useShown(
    useFreshRead(
      useCallback(() => getDiary(userId), [userId]),
      TABLES,
    ),
  );
};

/** What was written on `day`, in that order. */
export const useDiaryOn = (day: IsoDay): readonly DiaryEntry[] | null => {
  const userId = useAppSelector(selectUserId);
  return useShown(
    useFreshRead(
      useCallback(() => getDiaryIn(userId, day, day), [userId, day]),
      TABLES,
    ),
  );
};
