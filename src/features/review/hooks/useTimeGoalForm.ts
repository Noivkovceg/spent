import {useCallback, useMemo, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectActiveCategories, selectCategoryData} from '../../../store/slices/categoryDataSlice';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createTimeGoal, deleteTimeGoal, updateTimeGoal} from '../../../data/services/goalService';
import {getEntriesIn} from '../../../data/services/timeService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {shiftIsoDay, todayIsoDay} from '../../../domain/dates';
import {commonTitles, startingTarget, steppedTarget, subjectFacts, windowOf} from '../../../domain/goalProgress';
import type {TimeGoalData} from '../../../domain/goals';
import type {Bound} from '../../../domain/habits';
import {MINUTE_MS} from '../../../domain/time';
import {useDialog} from '../../../ui/context/DialogContext';
import {leaveSaved} from '../../../ui/hooks/useDiscardGuard';
import {useReportSaveFailure} from '../../../ui/hooks/useReportFailure';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';

type About = 'one' | 'category';

const TABLES: readonly WatchedTable[] = ['time_entries'];
/** How far back "lately" reaches: whole weeks, so weekdays and weekends weigh the same. */
const WEEKS_BACK = 4;
const SUGGESTIONS = 6;
/** A goal that starts from nothing: five hours. */
const FIRST_MINUTES = 5 * 60;
/** There are no more hours in a week. */
const MOST_MINUTES = 7 * 24 * 60;

/** State and save for a weekly time goal; `goal` null to make a new one. */
export const useTimeGoalForm = (goal: TimeGoalData | null) => {
  const {t} = useTranslation();
  const {showDialog} = useDialog();
  const userId = useAppSelector(selectUserId);
  const active = useAppSelector(selectActiveCategories);
  const all = useAppSelector(selectCategoryData);

  const load = useCallback(async () => {
    const today = todayIsoDay();
    const window = windowOf({start: shiftIsoDay(today, -7 * WEEKS_BACK), next: today});
    return {entries: await getEntriesIn(userId, window), window, now: Date.now()};
  }, [userId]);
  const read = useFreshRead(load, TABLES);

  const [about, setAbout] = useState<About>(goal && goal.title === '' ? 'category' : 'one');
  const [title, setTitle] = useState(goal?.title ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(goal?.categoryId ?? null);
  const [kind, setKind] = useState<Bound>(goal?.kind ?? 'atLeast');
  /** The time the user set; null while it follows from the last weeks. */
  const [chosenMinutes, setChosenMinutes] = useState<number | null>(goal?.minutes ?? null);

  const subject = useMemo(
    () => (about === 'one' ? {title: title.trim(), categoryId: null} : {title: '', categoryId}),
    [about, title, categoryId],
  );
  const named = subject.title !== '' || subject.categoryId !== null;
  const lately = useMemo(() => {
    if (!read || !named) {
      return null;
    }
    const {ms} = subjectFacts(subject, {payments: [], refunds: [], entries: read.entries}, read.window, read.now);
    return Math.round(ms / WEEKS_BACK / MINUTE_MS);
  }, [read, named, subject]);
  const suggestions = useMemo(
    () => (read ? commonTitles('time', {payments: [], entries: read.entries}, read.window, read.now, SUGGESTIONS) : []),
    [read],
  );
  const minutes =
    chosenMinutes ?? Math.min(MOST_MINUTES, lately ? startingTarget('time', kind, lately) : FIRST_MINUTES);

  const reportSaveFailure = useReportSaveFailure('review.saveFailed');
  const saving = useRef(false);
  const save = async () => {
    if (!named || saving.current) {
      return;
    }
    saving.current = true;
    const fields = {...subject, kind, minutes};
    try {
      if (goal) {
        await updateTimeGoal(goal.id, fields);
      } else {
        await createTimeGoal(userId, fields);
      }
    } catch (error) {
      saving.current = false;
      await reportSaveFailure(error);
      return;
    }
    leaveSaved();
  };

  const remove = async () => {
    if (!goal) {
      return;
    }
    const confirmed = await showDialog({
      type: 'warning',
      tone: 'danger',
      message: t('review.deleteGoalConfirm'),
      okLabel: t('common.delete'),
    });
    if (!confirmed) {
      return;
    }
    try {
      await deleteTimeGoal(goal.id);
    } catch (error) {
      await reportSaveFailure(error);
      return;
    }
    leaveSaved();
  };

  return {
    about,
    setAbout,
    title,
    setTitle,
    suggestions,
    categories: active,
    category: all.find(category => category.id === categoryId),
    setCategoryId,
    kind,
    chooseKind: (next: Bound) => {
      setKind(next);
      // A figure the user set stays; one that followed from the last weeks follows the new way.
      if (!goal) {
        setChosenMinutes(null);
      }
    },
    minutes,
    /** What the user set by hand, for the question before leaving. */
    chosenMinutes,
    step: (by: -1 | 1) => setChosenMinutes(Math.min(MOST_MINUTES, steppedTarget('time', kind, minutes, by))),
    /** Minutes a week over the last four weeks; null until it is about something. */
    lately,
    named,
    save,
    remove,
  };
};
