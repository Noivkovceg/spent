import {AppState} from 'react-native';
import {i18n} from '../../i18n';
import {applyHabitActions} from '../../data/services/habitActions';
import {getHabitEntries, getHabits} from '../../data/services/habitService';
import {observeTables} from '../../data/services/tableChanges';
import {getAllUsers} from '../../data/services/userService';
import {hasHabitWidget, writeHabitSnapshot} from '../../data/habitWidget';
import {shiftIsoDay, todayIsoDay} from '../../domain/dates';
import {habitOnDay, lookBack, type DayMark} from '../../domain/habitDays';
import type {HabitData, HabitEntryData} from '../../domain/habits';
import type {IsoDay} from '../../domain/types';
import {afterInteractions} from '../../platform/afterInteractions';
import {getWeekdayShortNames} from '../../platform/dateFormat';
import {appendErrorLog} from '../../platform/errorLog';
import {formatNumber} from '../../platform/numberFormat';
import {whenSettled} from '../../platform/settled';
import {accentPreference} from '../../ui/accentPreference';
import {ownColorsPreference} from '../../ui/ownColors';
import {widgetFaces} from './face';

/**
 * Keeps the home-screen habits in step with the data (Spent, stage 3): one JSON snapshot after every
 * change to the habits, debounced, and on return to the foreground, once what was ticked on the widget
 * itself is saved.
 */

const DEBOUNCE_MS = 300;
/** Today and the days after it: the widget goes on to the next day while the app stays closed. */
const DAYS = 7;
/** The days before today that the week of habits shows. */
const DAYS_BEFORE = 6;

/** One day's habits as the widget draws them. */
const dayOf = (habits: readonly HabitData[], entries: readonly HabitEntryData[], day: IsoDay) => ({
  day,
  habits: habits.flatMap(habit => {
    const own = entries.filter(entry => entry.habitId === habit.id);
    const {mark, due} = habitOnDay(habit, own, day);
    if (!due) {
      return [];
    }
    const amount = own.find(entry => entry.day === day)?.value ?? 0;
    return [
      {
        id: habit.id,
        title: habit.title,
        done: mark === 'done',
        // Skipped, said to be missed, or over its limit: nothing left to do, but not done either.
        over: mark === 'skipped' || mark === 'missed' || (mark === 'short' && habit.targetKind === 'atMost'),
        // A number is said in the app: the widget shows how far it is and opens the habit.
        number:
          habit.kind === 'number'
            ? i18n.t('habits.amountOf', {amount: formatNumber(amount), target: formatNumber(habit.target)})
            : '',
      },
    ];
  }),
});

/** How a habit read on a day before today. */
const markOf = (habit: HabitData, entries: readonly HabitEntryData[], day: IsoDay): DayMark =>
  habitOnDay(
    habit,
    entries.filter(entry => entry.habitId === habit.id),
    day,
  ).mark;

const computeHabitSnapshot = async (): Promise<string> => {
  const t = i18n.t.bind(i18n);
  const [user] = await getAllUsers();
  const today = todayIsoDay();
  const habits = user ? await getHabits(user.id) : [];
  const from = shiftIsoDay(today, -DAYS_BEFORE - Math.max(1, ...habits.map(lookBack)));
  const entries = user && habits.length > 0 ? await getHabitEntries(user.id, from, today) : [];
  return JSON.stringify({
    days: Array.from({length: DAYS}, (_, i) => dayOf(habits, entries, shiftIsoDay(today, i))),
    // Every habit, for the widgets of a whole week and of one habit alone, and how it stood on the days before.
    all: habits.map(({id, title, kind}) => ({id, title, number: kind === 'number'})),
    before: Array.from({length: DAYS_BEFORE}, (_, i) => {
      const day = shiftIsoDay(today, i - DAYS_BEFORE);
      return {day, marks: Object.fromEntries(habits.map(habit => [habit.id, markOf(habit, entries, day)]))};
    }),
    letters: getWeekdayShortNames().map(name => [...name][0]?.toLocaleUpperCase() ?? ''),
    ...widgetFaces(),
    words: {
      title: t('habits.title'),
      // By how many are left, so the widget needs no plural rules of its own.
      left: Array.from({length: habits.length + 1}, (_, count) =>
        count === 0 ? t('habits.allDone') : t('habits.left', {count}),
      ),
      empty: habits.length === 0 ? t('habitWidget.noHabits') : t('habitWidget.nothingToday'),
      openToSee: t('habitWidget.openToSee'),
      more: t('habitWidget.more', {number: '{n}'}),
      tick: t('habits.markDone', {title: '{t}'}),
      untick: t('habits.markOpen', {title: '{t}'}),
      open: t('habitWidget.openHabit', {title: '{t}'}),
      noHabits: t('habitWidget.noHabits'),
      ofLastDays: t('habitWidget.ofLastDays', {days: '{n}'}),
      choose: t('habitWidget.choose'),
    },
  });
};

const publishHabits = async (): Promise<void> => {
  try {
    writeHabitSnapshot(await computeHabitSnapshot());
  } catch (error) {
    appendErrorLog(error, false); // the widget keeps what it showed
  }
};

/** Starts keeping the habits widget current; returns the stop function. */
export const startHabitWidget = (): (() => void) => {
  if (!hasHabitWidget()) {
    return () => undefined;
  }
  const catchUp = (): void => {
    void applyHabitActions().then(publishing.ask);
  };
  const publishing: ReturnType<typeof whenSettled> = whenSettled(
    () => {
      void publishHabits();
    },
    DEBOUNCE_MS,
    catchUp,
  );
  const changes = observeTables(['habits', 'habit_entries', 'users']).subscribe(publishing.ask);
  // Android: the notifications were pulled down over the app and are gone again. Done may have been pressed there.
  const shade = AppState.addEventListener('focus', catchUp);
  i18n.on('languageChanged', publishing.ask);
  const unsubscribes = [accentPreference, ownColorsPreference].map(preference => preference.subscribe(publishing.ask));
  const idle = afterInteractions(catchUp);
  return () => {
    idle.cancel();
    changes.unsubscribe();
    shade.remove();
    publishing.stop();
    i18n.off('languageChanged', publishing.ask);
    unsubscribes.forEach(unsubscribe => unsubscribe());
  };
};
