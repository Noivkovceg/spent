import {AppState} from 'react-native';
import {i18n} from '../../i18n';
import {applyTimerActions} from '../../data/services/timerActions';
import {getAllUsers} from '../../data/services/userService';
import {getEntriesIn, getRecentTitles, getRunningEntries} from '../../data/services/timeService';
import {getTaskProgress} from '../../data/services/reviewService';
import {getTaskById} from '../../data/services/taskService';
import {observeTables} from '../../data/services/tableChanges';
import {hasTimerWidget, writeTimerSnapshot} from '../../data/timerWidget';
import {todayIsoDay} from '../../domain/dates';
import {coveredPerDay, daySpan, durationOf, HOUR_MS, MINUTE_MS, SLIP_MS, type TimeEntryData} from '../../domain/time';
import {afterInteractions} from '../../platform/afterInteractions';
import {appLockPreference} from '../../platform/appLockPreference';
import {appendErrorLog} from '../../platform/errorLog';
import {timerAskHoursPreference, timerDuePreference, timerNoticePreference} from '../../platform/timerPreferences';
import {accentPreference} from '../../ui/accentPreference';
import {ownColorsPreference} from '../../ui/ownColors';
import {widgetFaces} from './face';

/**
 * Keeps the home-screen timer and the running timer's notification in step with the data (Spent,
 * stage 1): one JSON snapshot after every change to the time, debounced, and on return to the app, once
 * what was pressed on them is saved. They count by themselves from the start time; nothing is sent
 * while it runs.
 */

const DEBOUNCE_MS = 300;
/** The recent things told: three fit on the widget, which leaves out those that run. */
const QUICK = 6;

/** When the time planned for the timer's task is used up, counting what was spent on it before; 0 for no plan. */
const planOf = async ({id, taskId, startAt}: TimeEntryData): Promise<{plannedMs: number; dueAt: number}> => {
  if (taskId === null || !timerDuePreference.get()) {
    return {plannedMs: 0, dueAt: 0};
  }
  const [task, progress] = await Promise.all([getTaskById(taskId), getTaskProgress([taskId])]);
  const plannedMs = (task?.minutes ?? 0) * MINUTE_MS;
  const before = (progress.get(taskId)?.spans ?? [])
    .filter(span => span.id !== id && span.endAt !== null)
    .reduce((sum, span) => sum + durationOf(span, startAt), 0);
  return {plannedMs, dueAt: plannedMs > before ? startAt + plannedMs - before : 0};
};

const asRunning = async (entry: TimeEntryData) => {
  const {id, title, startAt} = entry;
  return {id, title, startAt, ...(await planOf(entry))};
};

/** The one stopped last, while a press on the widget may still take that back; null when it is too long ago. */
const lastStopped = (entries: readonly TimeEntryData[], now: number): TimeEntryData | null => {
  const ended = entries.filter(({endAt}) => endAt !== null && now - endAt <= SLIP_MS);
  return ended.sort((a, b) => (a.endAt ?? 0) - (b.endAt ?? 0)).at(-1) ?? null;
};

const computeTimerSnapshot = async (now: number): Promise<string> => {
  const t = i18n.t.bind(i18n);
  const [user] = await getAllUsers();
  const day = todayIsoDay();
  const [going, entries, recent] = user
    ? await Promise.all([
        getRunningEntries(user.id),
        getEntriesIn(user.id, daySpan(day)),
        getRecentTitles(user.id, QUICK),
      ])
    : [[], [], []];
  // From the start of the one that was there first, every minute is counted by the widget.
  const countedFrom = going.at(-1)?.startAt ?? now;
  const stopped = lastStopped(entries, now);
  return JSON.stringify({
    ready: user !== undefined,
    day,
    // The finished time only, up to where the first running one starts: the widget adds those, which grow without the app.
    dayMs:
      coveredPerDay(
        entries.flatMap(({startAt, endAt}) =>
          endAt !== null && startAt < countedFrom ? [{startAt, endAt: Math.min(endAt, countedFrom)}] : [],
        ),
        [day],
        now,
      )[0] ?? 0,
    // The one started last first.
    timers: await Promise.all(going.map(asRunning)),
    stopped: stopped ? {...(await asRunning(stopped)), endAt: stopped.endAt} : null,
    notice: timerNoticePreference.get(),
    askAfterMs: timerAskHoursPreference.get() * HOUR_MS,
    // What was timed before is not named on the home screen of a locked app.
    quick: (appLockPreference.get() ? [] : recent).map(item => ({
      title: item.title,
      taskId: item.taskId ?? '',
      categoryId: item.categoryId ?? '',
    })),
    ...widgetFaces(),
    words: {
      start: t('time.start'),
      stop: t('time.stop'),
      noName: t('time.noName'),
      today: t('time.timeToday'),
      running: t('timerWidget.running'),
      hours: t('time.hours', {hours: '{h}'}),
      hoursMinutes: t('time.hoursMinutes', {hours: '{h}', minutes: '{m}'}),
      minutes: t('time.minutes', {minutes: '{m}'}),
      startOf: t('timerWidget.startOf', {title: '{t}'}),
      openToStart: t('timerWidget.openToStart'),
      more: t('timerWidget.more', {total: '{n}'}),
      another: t('timerWidget.another'),
      anotherSpoken: t('time.another'),
      stopped: t('timerWidget.stopped', {title: '{t}'}),
      goOn: t('time.goOn'),
      ask: t('timerWidget.ask', {title: '{t}'}),
      ranFor: t('timerWidget.ranFor', {length: '{t}'}),
      due: t('timerWidget.due', {title: '{t}'}),
      dueAfter: t('timerWidget.dueAfter', {length: '{t}'}),
      keep: t('timerWidget.keep'),
      endedEarlier: t('timerWidget.endedEarlier'),
      channelRunning: t('settings.timerNotice'),
      channelAsk: t('settings.timerAsk'),
      channelDue: t('settings.timerDue'),
    },
  });
};

const publishTimer = async (): Promise<void> => {
  try {
    writeTimerSnapshot(await computeTimerSnapshot(Date.now()));
  } catch (error) {
    appendErrorLog(error, false); // the widget keeps what it showed
  }
};

/** Starts keeping the timer widget current; returns the stop function. */
export const startTimerWidget = (): (() => void) => {
  if (!hasTimerWidget()) {
    return () => undefined;
  }
  let timer: ReturnType<typeof setTimeout> | null = null;
  // Timers do not run once the app is out of sight: a change on the way out is written at once.
  let away = false;
  const publishNow = (): void => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    void publishTimer();
  };
  const schedule = (): void => {
    if (away) {
      publishNow();
      return;
    }
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(publishNow, DEBOUNCE_MS);
  };
  const catchUp = (): void => {
    void applyTimerActions().then(schedule);
  };
  // `users`: once the user is made, the widget stops asking to open the app.
  const changes = observeTables(['time_entries', 'tasks', 'users']).subscribe(schedule);
  const appState = AppState.addEventListener('change', state => {
    away = state !== 'active';
    if (state === 'active') {
      catchUp();
    } else if (timer) {
      publishNow();
    }
  });
  // Android: the notifications were pulled down over the app and are gone again. Stop may have been pressed there.
  const shade = AppState.addEventListener('focus', catchUp);
  i18n.on('languageChanged', schedule);
  const unsubscribes = [
    accentPreference,
    ownColorsPreference,
    appLockPreference,
    timerNoticePreference,
    timerDuePreference,
    timerAskHoursPreference,
  ].map(preference => preference.subscribe(schedule));
  const idle = afterInteractions(catchUp);
  return () => {
    if (timer) {
      clearTimeout(timer);
    }
    idle.cancel();
    changes.unsubscribe();
    appState.remove();
    shade.remove();
    i18n.off('languageChanged', schedule);
    unsubscribes.forEach(unsubscribe => unsubscribe());
  };
};
