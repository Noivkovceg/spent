import {AppState} from 'react-native';
import {i18n} from '../../i18n';
import {applyTimerActions} from '../../data/services/timerActions';
import {getAllUsers} from '../../data/services/userService';
import {getEntriesIn, getRecentTitles, getRunningEntry} from '../../data/services/timeService';
import {observeTables} from '../../data/services/tableChanges';
import {hasTimerWidget, writeTimerSnapshot} from '../../data/timerWidget';
import {todayIsoDay} from '../../domain/dates';
import {coveredPerDay, daySpan} from '../../domain/time';
import {afterInteractions} from '../../platform/afterInteractions';
import {appendErrorLog} from '../../platform/errorLog';
import {ACCENTS} from '../../ui/accents';
import {accentPreference} from '../../ui/accentPreference';

/**
 * Keeps the home-screen timer in step with the data (Spent, stage 1): one JSON snapshot after every
 * change to the time, debounced, and on return to the foreground, once what was pressed on the widget
 * itself is saved. The widget counts by itself from the start time; nothing is sent while it runs.
 */

const DEBOUNCE_MS = 300;
/** The recent things the widget offers to start again. */
const QUICK = 3;

const computeTimerSnapshot = async (now: number): Promise<string> => {
  const t = i18n.t.bind(i18n);
  const [user] = await getAllUsers();
  const day = todayIsoDay();
  const [running, entries, recent] = user
    ? await Promise.all([
        getRunningEntry(user.id),
        getEntriesIn(user.id, daySpan(day)),
        getRecentTitles(user.id, QUICK + 1),
      ])
    : [null, [], []];
  const {light, dark} = ACCENTS[accentPreference.get()];
  const face = (roles: typeof light | typeof dark) => ({
    card: roles.hero,
    raise: roles.heroRaise,
    quiet: roles.onHeroQuiet,
  });
  return JSON.stringify({
    ready: user !== undefined,
    day,
    // The finished time only: the widget adds the running one, which grows without the app.
    dayMs:
      coveredPerDay(
        entries.filter(entry => entry.endAt !== null),
        [day],
        now,
      )[0] ?? 0,
    running: running ? {id: running.id, title: running.title, startAt: running.startAt} : null,
    quick: recent
      .filter(item => item.title !== running?.title)
      .slice(0, QUICK)
      .map(item => ({title: item.title, taskId: item.taskId ?? '', categoryId: item.categoryId ?? ''})),
    light: face(light),
    dark: face(dark),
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
  i18n.on('languageChanged', schedule);
  const unsubscribeAccent = accentPreference.subscribe(schedule);
  const idle = afterInteractions(catchUp);
  return () => {
    if (timer) {
      clearTimeout(timer);
    }
    idle.cancel();
    changes.unsubscribe();
    appState.remove();
    i18n.off('languageChanged', schedule);
    unsubscribeAccent();
  };
};
