import {AppState} from 'react-native';
import {i18n} from '../../i18n';
import {applyTimerActions} from '../../data/services/timerActions';
import {getAllUsers} from '../../data/services/userService';
import {getEntriesIn, getRecentTitles, getRunningEntries} from '../../data/services/timeService';
import {observeTables} from '../../data/services/tableChanges';
import {hasTimerWidget, writeTimerSnapshot} from '../../data/timerWidget';
import {todayIsoDay} from '../../domain/dates';
import {coveredPerDay, daySpan, HOUR_MS, type TimeEntryData} from '../../domain/time';
import {afterInteractions} from '../../platform/afterInteractions';
import {appendErrorLog} from '../../platform/errorLog';
import {timerAskHoursPreference, timerNoticePreference} from '../../platform/timerPreferences';
import {ACCENTS} from '../../ui/accents';
import {accentPreference} from '../../ui/accentPreference';

/**
 * Keeps the home-screen timer and the running timer's notification in step with the data (Spent,
 * stage 1): one JSON snapshot after every change to the time, debounced, and on return to the app, once
 * what was pressed on them is saved. They count by themselves from the start time; nothing is sent
 * while it runs.
 */

const DEBOUNCE_MS = 300;
/** The recent things the widget offers to start again. */
const QUICK = 3;

const asRunning = ({id, title, startAt}: TimeEntryData) => ({id, title, startAt});

const computeTimerSnapshot = async (now: number): Promise<string> => {
  const t = i18n.t.bind(i18n);
  const [user] = await getAllUsers();
  const day = todayIsoDay();
  const [going, entries, recent] = user
    ? await Promise.all([
        getRunningEntries(user.id),
        getEntriesIn(user.id, daySpan(day)),
        getRecentTitles(user.id, QUICK + 1),
      ])
    : [[], [], []];
  const [running] = going;
  // With two at once, the one that was there first: from its start on, every minute is counted by the widget.
  const below = going.length > 1 ? going[going.length - 1] : undefined;
  const countedFrom = (below ?? running)?.startAt ?? now;
  const {light, dark} = ACCENTS[accentPreference.get()];
  const face = (roles: typeof light | typeof dark) => ({
    card: roles.hero,
    raise: roles.heroRaise,
    quiet: roles.onHeroQuiet,
  });
  return JSON.stringify({
    ready: user !== undefined,
    day,
    // The finished time only, up to where the running one starts: the widget adds that, which grows without the app.
    dayMs:
      coveredPerDay(
        entries.flatMap(({startAt, endAt}) =>
          endAt !== null && startAt < countedFrom ? [{startAt, endAt: Math.min(endAt, countedFrom)}] : [],
        ),
        [day],
        now,
      )[0] ?? 0,
    running: running ? asRunning(running) : null,
    below: below ? asRunning(below) : null,
    notice: timerNoticePreference.get(),
    askAfterMs: timerAskHoursPreference.get() * HOUR_MS,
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
      also: t('timerWidget.also', {title: '{t}'}),
      ask: t('timerWidget.ask', {title: '{t}'}),
      ranFor: t('timerWidget.ranFor', {length: '{t}'}),
      keep: t('timerWidget.keep'),
      endedEarlier: t('timerWidget.endedEarlier'),
      channelRunning: t('settings.timerNotice'),
      channelAsk: t('settings.timerAsk'),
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
  const unsubscribes = [accentPreference, timerNoticePreference, timerAskHoursPreference].map(preference =>
    preference.subscribe(schedule),
  );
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
