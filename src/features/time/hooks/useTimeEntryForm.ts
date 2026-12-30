import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {getTasks} from '../../../data/services/taskService';
import {
  brokenTimeRule,
  createTimeEntry,
  getExpensesOfEntries,
  getRecentTitles,
  resumeTimer,
  startSameAgain,
  updateTimeEntry,
  type PaidDuring,
  type RecentTitle,
} from '../../../data/services/timeService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {DAY_MS, HOUR_MS, MINUTE_MS, daySpan, type Span, type TaskData, type TimeEntryData} from '../../../domain/time';
import {titleKey} from '../../../domain/titleKey';
import {todayIsoDay} from '../../../domain/dates';
import type {IsoDay} from '../../../domain/types';
import {appendErrorLog} from '../../../platform/errorLog';
import {leaveSaved} from '../../../ui/hooks/useDiscardGuard';
import {useFreshWhileFocused} from '../../../ui/hooks/useFreshWhileFocused';
import {useReportSaveFailure} from '../../../ui/hooks/useReportFailure';
import {useCategoryChoice} from '../../../ui/hooks/useCategoryChoice';
import {useAskGoOn} from './useAskGoOn';
import {useRemoval} from './useRemoval';

/** How many suggestions fit without pushing the times off the screen. */
const SUGGESTIONS = 6;
const RECENT = 40;
const EXPENSES: readonly WatchedTable[] = ['expenses'];

const toMinute = (ms: number): number => Math.floor(ms / MINUTE_MS) * MINUTE_MS;

/** Where the times start: the entry's own, the gap it fills, or the last hour (noon to one on a day gone by). */
const openingTimes = (
  entry: TimeEntryData | null,
  day: IsoDay,
  gap: Span | null,
): {startAt: number; endAt: number | null} => {
  if (entry) {
    return {startAt: entry.startAt, endAt: entry.endAt};
  }
  if (gap) {
    return {startAt: gap.start, endAt: gap.end};
  }
  const endAt = day === todayIsoDay() ? toMinute(Date.now()) : daySpan(day).start + 13 * HOUR_MS;
  return {startAt: endAt - HOUR_MS, endAt};
};

/**
 * An end earlier than the start is the next day's when that has already happened: "23:00 to 00:30"
 * is typed as two times, and nobody changes the day as well.
 */
const settleEnd = (startAt: number, endAt: number): number => {
  const nextDay = new Date(endAt);
  // By the calendar, not by 24 hours: the night the clocks change is longer or shorter.
  nextDay.setDate(nextDay.getDate() + 1);
  const next = nextDay.getTime();
  return endAt <= startAt && next <= Date.now() + MINUTE_MS && next - startAt < DAY_MS ? next : endAt;
};

/**
 * What it may have been, the likeliest first: the tasks that are due and what was done lately, some of
 * each among those that show, then the rest, and the tasks for another day last. A title that is a
 * task's stands for the task.
 */
const likelyTitles = (tasks: readonly TaskData[], recent: readonly RecentTitle[], today: IsoDay): RecentTitle[] => {
  const asTitle = (task: TaskData): RecentTitle => ({
    title: task.title,
    categoryId: task.categoryId,
    taskId: task.id,
  });
  const isDue = (task: TaskData): boolean => task.plannedDay !== null && task.plannedDay <= today;
  const due = tasks.filter(isDue).map(asTitle);
  const others = tasks.filter(task => !isDue(task)).map(asTitle);
  const ofTask = new Map([...others, ...due].map(item => [titleKey(item.title), item]));
  const each = SUGGESTIONS / 2;
  const byKey = new Map<string, RecentTitle>();
  for (const item of [...due.slice(0, each), ...recent.slice(0, each), ...due.slice(each), ...recent, ...others]) {
    const key = titleKey(item.title);
    if (!byKey.has(key)) {
      byKey.set(key, ofTask.get(key) ?? item);
    }
  }
  return [...byKey.values()];
};

/** State and save for a stretch of time: `entry` null to type in a new one, on `day` or over `gap`. */
export const useTimeEntryForm = (entry: TimeEntryData | null, day: IsoDay, gap: Span | null = null) => {
  const {t} = useTranslation();
  const {removeEntry} = useRemoval(true);
  const userId = useAppSelector(selectUserId);
  const [title, setTitleText] = useState(entry?.title ?? '');
  const [taskId, setTaskId] = useState<string | null>(entry?.taskId ?? null);
  const [times, setTimes] = useState(() => openingTimes(entry, day, gap));
  const [known, setKnown] = useState<readonly RecentTitle[]>([]);
  const [paid, setPaid] = useState<readonly PaidDuring[]>([]);
  const category = useCategoryChoice(title, entry?.categoryId ?? null, Boolean(entry?.categoryId || entry?.taskId));

  useEffect(() => {
    if (!userId) {
      return undefined;
    }
    let live = true;
    Promise.all([getTasks(userId, Number.MAX_SAFE_INTEGER), getRecentTitles(userId, RECENT)])
      .then(([tasks, recent]) => {
        if (!live) {
          return;
        }
        setKnown(likelyTitles(tasks, recent, todayIsoDay()));
      })
      .catch((error: unknown) => appendErrorLog(error, false));
    return () => {
      live = false;
    };
  }, [userId]);

  const entryId = entry?.id;
  const readPaid = useCallback(() => {
    if (entryId === undefined) {
      return;
    }
    getExpensesOfEntries([entryId])
      .then(setPaid)
      .catch((error: unknown) => appendErrorLog(error, false));
  }, [entryId]);
  useFreshWhileFocused(readPaid, EXPENSES);

  const suggestions = useMemo(() => {
    const typed = titleKey(title);
    return known
      .filter(item => titleKey(item.title) !== typed && titleKey(item.title).includes(typed))
      .slice(0, SUGGESTIONS);
  }, [known, title]);

  const setTitle = useCallback((text: string) => {
    setTitleText(text);
    setTaskId(null); // other words: no longer that task
  }, []);
  const {settle} = category;
  const pickSuggestion = useCallback(
    (item: RecentTitle) => {
      setTitleText(item.title);
      setTaskId(item.taskId);
      settle(item.categoryId);
    },
    [settle],
  );

  const setStartAt = useCallback((startAt: number) => setTimes(was => ({...was, startAt})), []);
  const setEndAt = useCallback(
    (endAt: number) => setTimes(was => ({...was, endAt: settleEnd(was.startAt, endAt)})),
    [],
  );
  const stopNow = useCallback(() => setTimes(was => ({...was, endAt: Math.max(Date.now(), was.startAt + 1000)})), []);

  const broken = brokenTimeRule(times.startAt, times.endAt, Date.now());
  const timeError =
    broken === 'endBeforeStart'
      ? t('time.endBeforeStart')
      : broken === 'inFuture'
        ? t('time.inFuture')
        : broken === 'tooLong'
          ? t('time.tooLong')
          : undefined;

  const reportSaveFailure = useReportSaveFailure('time.saveFailed');
  // Two taps in one frame must not make two entries (M7).
  const saving = useRef(false);
  const {categoryId} = category;
  const save = useCallback(async () => {
    if (timeError !== undefined || saving.current) {
      return;
    }
    saving.current = true;
    const subject = {taskId, title, categoryId};
    try {
      if (entryId !== undefined) {
        await updateTimeEntry(entryId, {...subject, startAt: times.startAt, endAt: times.endAt ?? undefined});
      } else if (times.endAt !== null) {
        await createTimeEntry(userId, {...subject, startAt: times.startAt, endAt: times.endAt});
      }
    } catch (error) {
      saving.current = false;
      await reportSaveFailure(error);
      return;
    }
    leaveSaved();
  }, [timeError, taskId, title, categoryId, entryId, times, userId, reportSaveFailure]);

  const askGoOn = useAskGoOn();
  /** It was not over yet: what is typed is kept, and the timer goes on. */
  const goOn = useCallback(async () => {
    if (!entry || entry.endAt === null || timeError !== undefined || saving.current) {
      return;
    }
    const how = await askGoOn(entry.endAt);
    if (how === null || saving.current) {
      return;
    }
    saving.current = true;
    const subject = {taskId, title, categoryId};
    try {
      if (how === 'count') {
        await resumeTimer(entry.id);
        await updateTimeEntry(entry.id, {...subject, startAt: times.startAt});
      } else {
        await updateTimeEntry(entry.id, {...subject, startAt: times.startAt, endAt: times.endAt ?? undefined});
        await startSameAgain(userId, {...entry, ...subject});
      }
    } catch (error) {
      saving.current = false;
      await reportSaveFailure(error);
      return;
    }
    leaveSaved();
  }, [askGoOn, entry, timeError, taskId, title, categoryId, times, userId, reportSaveFailure]);

  const remove = useCallback(async () => {
    if (entry && (await removeEntry(entry))) {
      leaveSaved();
    }
  }, [entry, removeEntry]);

  return {
    title,
    setTitle,
    taskId,
    suggestions,
    pickSuggestion,
    category,
    times,
    setStartAt,
    setEndAt,
    stopNow,
    timeError,
    paid,
    save,
    goOn,
    remove,
  };
};
