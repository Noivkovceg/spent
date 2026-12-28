import {useCallback, useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createTask, deleteTask, updateTask} from '../../../data/services/taskService';
import {getEntriesOfTask} from '../../../data/services/timeService';
import {durationOf, type TaskData} from '../../../domain/time';
import {firstRepeatDay, meantDay, type TaskRepeat} from '../../../domain/taskRepeat';
import {todayIsoDay} from '../../../domain/dates';
import type {IsoDay} from '../../../domain/types';
import {repeatOf} from '../../../i18n/planWords';
import {appendErrorLog} from '../../../platform/errorLog';
import {rerunProducers} from '../../../pro/producers';
import {useDialog} from '../../../ui/context/DialogContext';
import {useAskForReminders} from '../../../ui/hooks/useAskForReminders';
import {leaveSaved} from '../../../ui/hooks/useDiscardGuard';
import {useReportSaveFailure} from '../../../ui/hooks/useReportFailure';
import {useCategoryChoice} from '../../../ui/hooks/useCategoryChoice';
import {useTaskSteps} from './useTaskSteps';

/** What a new task may open with: a place on the calendar, words from somewhere else. */
export interface TaskOpening {
  plannedDay?: IsoDay;
  startMinute?: number;
  title?: string;
}

/** The part of a task that says when. A time, a repeat or a reminder needs a day; without one there are none. */
export interface TaskPlan {
  plannedDay: IsoDay | null;
  startMinute: number | null;
  minutes: number | null;
  repeat: TaskRepeat | null;
  remindMinutes: number | null;
}

const planOf = (task: TaskData | null, opening: TaskOpening): TaskPlan =>
  task
    ? {
        plannedDay: task.plannedDay,
        startMinute: task.startMinute,
        minutes: task.minutes,
        repeat: repeatOf(task),
        remindMinutes: task.remindMinutes,
      }
    : {
        plannedDay: opening.plannedDay ?? (opening.startMinute === undefined ? null : todayIsoDay()),
        startMinute: opening.startMinute ?? null,
        minutes: null,
        repeat: null,
        remindMinutes: null,
      };

/** State and save for a task: `task` null to make a new one. */
export const useTaskForm = (task: TaskData | null, opening: TaskOpening = {}) => {
  const {t} = useTranslation();
  const {showDialog} = useDialog();
  const userId = useAppSelector(selectUserId);
  const [title, setTitle] = useState(task?.title ?? opening.title ?? '');
  const [note, setNote] = useState(task?.note ?? '');
  const [starred, setStarred] = useState(task?.starred ?? false);
  const [plan, setPlan] = useState<TaskPlan>(() => planOf(task, opening));
  /** The time spent on it so far, in ms; null until it is read, or for a new task. */
  const [spentMs, setSpentMs] = useState<number | null>(null);
  const category = useCategoryChoice(title, task?.categoryId ?? null, Boolean(task));

  const taskId = task?.id;
  const steps = useTaskSteps(taskId);
  useEffect(() => {
    if (taskId === undefined) {
      return undefined;
    }
    let live = true;
    getEntriesOfTask(taskId)
      .then(entries => {
        if (live) {
          const now = Date.now();
          setSpentMs(entries.reduce((sum, entry) => sum + durationOf(entry, now), 0));
        }
      })
      .catch((error: unknown) => appendErrorLog(error, false));
    return () => {
      live = false;
    };
  }, [taskId]);

  /** Taking the day off takes off what hangs on it; naming a time, a repeat or a reminder means today. */
  const changePlan = useCallback((patch: Partial<TaskPlan>) => {
    setPlan(was => {
      const next = {...was, ...patch};
      if (patch.plannedDay === null) {
        return {...next, startMinute: null, repeat: null, remindMinutes: null};
      }
      // Moved to another day, a monthly or yearly one is meant for that day of the month.
      if (
        patch.plannedDay !== undefined &&
        next.repeat &&
        (next.repeat.unit === 'month' || next.repeat.unit === 'year')
      ) {
        next.repeat = {...next.repeat, days: null};
      }
      const needsDay = next.startMinute !== null || next.repeat !== null || next.remindMinutes !== null;
      return next.plannedDay === null && needsDay ? {...next, plannedDay: todayIsoDay()} : next;
    });
  }, []);
  const setPlannedDay = useCallback((plannedDay: IsoDay | null) => changePlan({plannedDay}), [changePlan]);

  /** What the repeat is stored with: its weekdays, or the day of the month it is meant for. */
  const repeatFields = (): Pick<TaskData, 'repeatEvery' | 'repeatUnit' | 'repeatDays'> => {
    const {repeat, plannedDay} = plan;
    if (repeat === null || plannedDay === null) {
      return {repeatEvery: null, repeatUnit: null, repeatDays: null};
    }
    return {
      repeatEvery: repeat.every,
      repeatUnit: repeat.unit,
      repeatDays:
        repeat.unit === 'day' ? null : (repeat.days ?? (repeat.unit === 'week' ? null : meantDay(plannedDay))),
    };
  };

  const reportSaveFailure = useReportSaveFailure('tasks.saveFailed');
  const askForReminders = useAskForReminders();
  const saving = useRef(false);
  /** A new task written by a save whose steps then failed: the next save goes on with it. */
  const made = useRef<string | null>(null);
  const {categoryId} = category;
  const save = async () => {
    if (title.trim() === '' || saving.current) {
      return;
    }
    saving.current = true;
    const {plannedDay, startMinute, minutes, repeat, remindMinutes} = plan;
    const fields = {
      title,
      note: note.trim(),
      categoryId,
      starred,
      plannedDay: plannedDay !== null && repeat !== null ? firstRepeatDay(repeat, plannedDay) : plannedDay,
      startMinute,
      minutes,
      remindMinutes,
      ...repeatFields(),
    };
    try {
      let id = taskId ?? made.current;
      if (id === null) {
        id = await createTask(userId, fields);
        made.current = id;
      } else {
        await updateTask(id, fields);
      }
      await steps.saveFor(id);
    } catch (error) {
      saving.current = false;
      await reportSaveFailure(error);
      return;
    }
    await rerunProducers();
    if (remindMinutes !== null) {
      await askForReminders();
    }
    leaveSaved();
  };

  const remove = useCallback(async () => {
    if (taskId === undefined) {
      return;
    }
    const confirmed = await showDialog({
      type: 'warning',
      tone: 'danger',
      message: t('tasks.deleteConfirm'),
      okLabel: t('common.delete'),
    });
    if (!confirmed) {
      return;
    }
    try {
      await deleteTask(taskId);
    } catch (error) {
      await reportSaveFailure(error);
      return;
    }
    await rerunProducers();
    leaveSaved();
  }, [taskId, showDialog, t, reportSaveFailure]);

  return {
    title,
    setTitle,
    note,
    setNote,
    starred,
    setStarred,
    plan,
    changePlan,
    plannedDay: plan.plannedDay,
    setPlannedDay,
    category,
    steps,
    spentMs,
    save,
    remove,
  };
};
