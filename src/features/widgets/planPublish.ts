import {i18n} from '../../i18n';
import {writeBoard, hasBoards} from '../../data/boards';
import {getBlockRules, getBlocks} from '../../data/services/blockService';
import {getDiaryIn} from '../../data/services/diaryService';
import {observeTables} from '../../data/services/tableChanges';
import {getTasks, getTasksPlanned} from '../../data/services/taskService';
import {applyTaskTicks} from '../../data/services/taskTicks';
import {getAllUsers} from '../../data/services/userService';
import {momentOfMinute, placeBlocks, type PlacedBlock} from '../../domain/blocks';
import {shiftIsoDay, toDayKey, todayIsoDay} from '../../domain/dates';
import {daysOf, lastDayOf, periodFor, periodKeyOf, rangePeriod, shiftPeriodKey} from '../../domain/period';
import {arrangeTasks, daySpan, MINUTE_MS, type TaskData} from '../../domain/time';
import type {IsoDay} from '../../domain/types';
import {afterInteractions} from '../../platform/afterInteractions';
import {formatDisplayDate, getWeekdayShortNames} from '../../platform/dateFormat';
import {appendErrorLog} from '../../platform/errorLog';
import {whenSettled} from '../../platform/settled';
import {rotateWeekdays, weekStartOffset, weekStartPreference} from '../../platform/weekStart';
import {rerunProducers} from '../../pro/producers';
import {accentPreference} from '../../ui/accentPreference';
import {ownColorsPreference} from '../../ui/ownColors';
import {widgetFaces} from './face';

/**
 * Keeps the home-screen widgets about plans in step with the data (Spent): the task list, the schedule,
 * the month and the diary share one JSON snapshot, written after every change, debounced, and on return to
 * the foreground, once what was ticked on the home screen is saved. What was written in the diary is never
 * in it, only on which days something was.
 */

const DEBOUNCE_MS = 400;
/** The tasks the list can hold; the app has the rest. */
const MOST_TASKS = 50;
/** Today and the days after it: the schedule goes on while the app stays closed. */
const DAYS = 14;
/** The months the arrows reach, before and after this one. */
const MONTHS_BEFORE = 2;
const MONTHS_AFTER = 4;
/** What one day of the month has room for. */
const MOST_MARKS = 4;
/** How long a task planned for a time is on when nobody said how long it takes. */
const TASK_MINUTES = 30;

const clock = (moment: number): string => formatDisplayDate(new Date(moment), 'time');

const taskRow = (task: TaskData, today: IsoDay) => ({
  id: task.id,
  title: task.title,
  day: task.plannedDay ?? '',
  date: task.plannedDay ? formatDisplayDate(task.plannedDay, 'weekdayDayMonth') : '',
  at: task.startMinute === null ? '' : clock(momentOfMinute(task.plannedDay ?? today, task.startMinute)),
  starred: task.starred,
  done: task.doneAt !== null,
});

const taskItem = (task: TaskData, day: IsoDay) => {
  const start = task.startMinute === null ? 0 : momentOfMinute(day, task.startMinute);
  return {
    task: task.id,
    title: task.title,
    color: '',
    start,
    end: start && start + (task.minutes ?? TASK_MINUTES) * MINUTE_MS,
    at: start === 0 ? '' : clock(start),
    done: task.doneAt !== null,
  };
};

const blockItem = ({title, color, start, end}: PlacedBlock) => ({
  task: '',
  title,
  color,
  start,
  end,
  at: i18n.t('time.fromTo', {from: clock(start), to: clock(end)}),
  done: false,
});

const isWhole = (task: TaskData): boolean => task.parentId === null;

const computePlan = async (): Promise<string> => {
  const t = i18n.t.bind(i18n);
  const [user] = await getAllUsers();
  const today = todayIsoDay();
  const weekStart = weekStartPreference.get();
  const thisMonth = periodKeyOf(today);
  const months = Array.from({length: MONTHS_BEFORE + 1 + MONTHS_AFTER}, (_, i) =>
    shiftPeriodKey(thisMonth, i - MONTHS_BEFORE),
  );
  const from = periodFor(months[0] ?? thisMonth).start;
  const to = lastDayOf(periodFor(months.at(-1) ?? thisMonth));
  const [list, planned, rules, blocks, diary] = user
    ? await Promise.all([
        getTasks(user.id, daySpan(today).start),
        getTasksPlanned(user.id, from, to),
        getBlockRules(user.id),
        getBlocks(user.id, from, to),
        getDiaryIn(user.id, from, to),
      ])
    : [[], [], [], [], []];
  const {now, later, done} = arrangeTasks(list, today);
  const tasks = [...now, ...later, ...done];
  const days = daysOf(rangePeriod(today, shiftIsoDay(today, DAYS - 1)));
  const placed = placeBlocks(rules, blocks, days);
  const marks: Record<string, Array<{title: string; color: string; done: boolean}>> = {};
  const mark = (day: IsoDay, title: string, color: string, isDone: boolean): void => {
    (marks[day] ??= []).push({title, color, done: isDone});
  };
  // What is special about a day: not the blocks every week has, which would mark them all.
  blocks
    .filter(block => block.ruleId === null && !block.skipped)
    .forEach(({day, title, color}) => mark(day, title, color, false));
  planned
    .filter(isWhole)
    .forEach(({plannedDay, title, doneAt}) => plannedDay && mark(plannedDay, title, '', doneAt !== null));
  return JSON.stringify({
    ready: user !== undefined,
    tasks: tasks.slice(0, MOST_TASKS).map(task => taskRow(task, today)),
    tasksMore: Math.max(0, tasks.length - MOST_TASKS),
    days: days.map(day => {
      const items = [
        ...planned.filter(task => isWhole(task) && task.plannedDay === day).map(task => taskItem(task, day)),
        ...placed.filter(block => toDayKey(new Date(block.start)) === day).map(blockItem),
      ];
      return {
        day,
        weekday: formatDisplayDate(day, 'weekdayShort'),
        name: formatDisplayDate(day, 'weekdayLong'),
        short: formatDisplayDate(day, 'dayMonth'),
        items: items.sort((a, b) => a.start - b.start),
      };
    }),
    months: months.map(key => ({
      key,
      name: formatDisplayDate(periodFor(key).start, 'monthYearLong'),
      short: formatDisplayDate(periodFor(key).start, 'monthShort'),
    })),
    marks: Object.fromEntries(Object.entries(marks).map(([day, all]) => [day, all.slice(0, MOST_MARKS)])),
    written: [...new Set(diary.map(entry => entry.day))],
    letters: rotateWeekdays(getWeekdayShortNames(), weekStart).map(name => [...name][0]?.toLocaleUpperCase() ?? ''),
    /** Which day the week begins on, 0 for Sunday. */
    weekStart: weekStartOffset(weekStart),
    ...widgetFaces(),
    words: {
      tasks: t('tasks.title'),
      // By how many, so the widget needs no plural rules of its own.
      due: Array.from({length: tasks.length + 1}, (_, count) =>
        count === 0 ? t('boards.nothingDue') : t('boards.due', {count}),
      ),
      noTasks: t('boards.noTasks'),
      more: t('boards.moreTasks', {number: '{n}'}),
      add: t('tasks.add'),
      tick: t('tasks.markDone', {title: '{t}'}),
      untick: t('tasks.markOpen', {title: '{t}'}),
      open: t('habitWidget.openHabit', {title: '{t}'}),
      today: t('calendar.today'),
      tomorrow: t('calendar.tomorrow'),
      yesterday: t('calendar.yesterday'),
      dayAt: t('diary.dayAndTime', {day: '{d}', time: '{t}'}),
      anyTime: t('boards.anyTime'),
      now: t('boards.now'),
      nothingPlanned: t('boards.nothingPlanned'),
      openToSee: t('habitWidget.openToSee'),
      monthBefore: t('boards.monthBefore'),
      monthAfter: t('boards.monthAfter'),
      diary: t('diary.title'),
      write: t('diary.write'),
      wrote: t('boards.wrote'),
      notYet: t('boards.notYet'),
      daysWritten: t('boards.daysWritten', {days: '{n}'}),
      quickExpense: t('boards.expense'),
      quickIncome: t('boards.income'),
      quickTask: t('boards.task'),
      quickTimer: t('settings.sectionTimer'),
      screen: t('screenTime.soFar'),
      unlocks: t('boards.unlocks', {number: '{n}'}),
      screenAsk: t('boards.screenAsk'),
    },
  });
};

const publishPlan = async (): Promise<void> => {
  try {
    writeBoard('plan', await computePlan());
  } catch (error) {
    appendErrorLog(error, false); // the widgets keep what they showed
  }
};

/** Starts keeping the widgets about plans current; returns the stop function. */
export const startPlanWidgets = (): (() => void) => {
  if (!hasBoards()) {
    return () => undefined;
  }
  const catchUp = (): void => {
    void applyTaskTicks()
      // A task done on the home screen is not reminded of, and its next round is.
      .then(count => (count > 0 ? rerunProducers() : undefined))
      .catch((error: unknown) => appendErrorLog(error, false))
      .then(publishing.ask);
  };
  const publishing: ReturnType<typeof whenSettled> = whenSettled(
    () => {
      void publishPlan();
    },
    DEBOUNCE_MS,
    catchUp,
  );
  const changes = observeTables(['tasks', 'block_rules', 'blocks', 'diary_entries', 'users']).subscribe(publishing.ask);
  i18n.on('languageChanged', publishing.ask);
  const unsubscribes = [accentPreference, ownColorsPreference, weekStartPreference].map(preference =>
    preference.subscribe(publishing.ask),
  );
  const idle = afterInteractions(catchUp);
  return () => {
    idle.cancel();
    changes.unsubscribe();
    publishing.stop();
    i18n.off('languageChanged', publishing.ask);
    unsubscribes.forEach(unsubscribe => unsubscribe());
  };
};
