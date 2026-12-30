import {i18n} from '../../i18n';
import {displayCategoryName} from '../../i18n/displayNames';
import {getCurrencyByUserId} from '../../data/services/currencyService';
import {getWeekStatRows} from '../../data/services/reviewService';
import {observeTables} from '../../data/services/tableChanges';
import {getAllUsers} from '../../data/services/userService';
import {hasStatsWidget, writeStatsSnapshot} from '../../data/statsWidget';
import {shiftIsoDay, todayIsoDay} from '../../domain/dates';
import {daysOf, DEFAULT_MONTH_START_DAY} from '../../domain/period';
import {keptOf} from '../../domain/periodMath';
import {reportPeriod, weekOf} from '../../domain/timeReport';
import type {CategoryRef} from '../../domain/types';
import {weekStats} from '../../domain/weekStats';
import {afterInteractions} from '../../platform/afterInteractions';
import {appLockPreference} from '../../platform/appLockPreference';
import {getWeekdayShortNames} from '../../platform/dateFormat';
import {appendErrorLog} from '../../platform/errorLog';
import {formatAmountWithSymbol, formatCurrency} from '../../platform/numberFormat';
import {whenSettled} from '../../platform/settled';
import {rotateWeekdays, weekStartOffset, weekStartPreference} from '../../platform/weekStart';
import {widgetAmountsPreference} from '../../platform/widgetPreferences';
import {accentPreference} from '../../ui/accentPreference';
import {ownColorsPreference} from '../../ui/ownColors';
import {widgetFaces} from './face';

/**
 * Keeps the home-screen stats in step with the data (Spent): one JSON snapshot of the week after every
 * change to money, time or habits, debounced. Money is written here, ready to show; lengths and counts go
 * as numbers, because the timer and a tick on the home screen change them with the app closed.
 */

/** After the other widgets, whose snapshots a press waits for. */
const DEBOUNCE_MS = 900;

const computeStatsSnapshot = async (now: number): Promise<string> => {
  const t = i18n.t.bind(i18n);
  const [user] = await getAllUsers();
  const today = todayIsoDay();
  const weekStart = weekStartPreference.get();
  const weekOffset = weekStartOffset(weekStart);
  const report = reportPeriod('week', 0, today, {weekOffset, monthStartDay: DEFAULT_MONTH_START_DAY});
  const {period: week} = report;
  const before = weekOf(shiftIsoDay(week.start, -1), weekOffset);
  const [rows, currency] = user
    ? await Promise.all([
        getWeekStatRows(user.id, {start: before.start, next: week.next}),
        getCurrencyByUserId(user.id),
      ])
    : [null, undefined];
  const asCounted = (row: {amount: number; date: string; category?: CategoryRef}) => ({
    amount: row.amount,
    date: row.date,
    category: displayCategoryName(row.category?.name ?? '', t),
  });
  const {spent, ms, done} = weekStats(
    {
      payments: rows?.payments.map(asCounted) ?? [],
      refunds: rows?.refunds.map(asCounted) ?? [],
      entries: rows?.entries ?? [],
      habits: rows?.habits ?? [],
      habitEntries: rows?.habitEntries ?? [],
    },
    {report, today, now, weekOffset},
  );
  const money = (amount: number): string =>
    currency?.code
      ? formatAmountWithSymbol(amount, currency.code)
      : `${currency?.symbol ?? ''}${formatCurrency(amount)}`;
  const compared = (change: number, words: {more: string; less: string; same: string}): string =>
    change === 0 ? words.same : (change > 0 ? words.more : words.less).replace('{f}', money(Math.abs(change)));
  const total = spent.days.reduce((sum, day) => keptOf(sum, -day), 0);
  // A locked app keeps its figures off the home screen too, and what was done with the time.
  const locked = appLockPreference.get();
  const hidden = locked || !widgetAmountsPreference.get();
  const whole = {
    more: t('statsWidget.more', {figure: '{f}'}),
    less: t('statsWidget.less', {figure: '{f}'}),
    same: t('statsWidget.same'),
  };
  const brief = {
    more: t('statsWidget.moreBrief', {figure: '{f}'}),
    less: t('statsWidget.lessBrief', {figure: '{f}'}),
    same: t('statsWidget.sameBrief'),
  };
  // By day of the week: the widget goes on to the next one while the app stays closed.
  const changes = hidden || spent.before === null ? [] : spent.before.map(sum => keptOf(total, sum));
  return JSON.stringify({
    ready: user !== undefined,
    days: daysOf(week),
    letters: rotateWeekdays(getWeekdayShortNames(), weekStart).map(name => [...name][0]?.toLocaleUpperCase() ?? ''),
    money: {
      title: t('statsWidget.spent'),
      brief: t('statsWidget.spentBrief'),
      figure: hidden ? t('widget.hidden') : total < 0 ? t('refund.back', {amount: money(-total)}) : money(total),
      note: hidden ? t('statsWidget.hidden') : '',
      days: hidden ? [] : spent.days,
      changes: changes.map(change => compared(change, whole)),
      briefChanges: changes.map(change => compared(change, brief)),
      top: hidden ? [] : spent.top.map(({title, amount}) => ({title, figure: money(amount)})),
    },
    time: {
      title: t('statsWidget.time'),
      brief: t('statsWidget.timeBrief'),
      days: ms.days,
      before: ms.before ?? [],
      top: locked ? [] : ms.top,
    },
    habits: {
      title: t('statsWidget.habits'),
      brief: t('statsWidget.habitsBrief'),
      days: done.days,
      before: done.before ?? [],
      top: done.habits,
      // By how many, so the widget needs no plural rules of its own.
      times: Array.from({length: 7 * (rows?.habits.length ?? 0) + 1}, (_, count) => t('review.times', {count})),
    },
    ...widgetFaces(),
    words: {
      ...whole,
      moreBrief: brief.more,
      lessBrief: brief.less,
      sameBrief: brief.same,
      most: t('statsWidget.most', {title: '{t}', figure: '{f}'}),
      openToSee: t('statsWidget.openToSee'),
      hours: t('time.hours', {hours: '{h}'}),
      hoursMinutes: t('time.hoursMinutes', {hours: '{h}', minutes: '{m}'}),
      minutes: t('time.minutes', {minutes: '{m}'}),
    },
  });
};

const publishStats = async (): Promise<void> => {
  try {
    writeStatsSnapshot(await computeStatsSnapshot(Date.now()));
  } catch (error) {
    appendErrorLog(error, false); // the widgets keep what they showed
  }
};

/** Starts keeping the stats widgets current; returns the stop function. */
export const startStatsWidget = (): (() => void) => {
  if (!hasStatsWidget()) {
    return () => undefined;
  }
  const ask = (): void => publishing.ask();
  const publishing: ReturnType<typeof whenSettled> = whenSettled(
    () => {
      void publishStats();
    },
    DEBOUNCE_MS,
    ask,
  );
  const changes = observeTables([
    'expenses',
    'refunds',
    'categories',
    'currencies',
    'time_entries',
    'habits',
    'habit_entries',
    'users',
  ]).subscribe(ask);
  i18n.on('languageChanged', ask);
  const unsubscribes = [
    accentPreference,
    ownColorsPreference,
    appLockPreference,
    weekStartPreference,
    widgetAmountsPreference,
  ].map(preference => preference.subscribe(ask));
  const idle = afterInteractions(ask);
  return () => {
    idle.cancel();
    changes.unsubscribe();
    publishing.stop();
    i18n.off('languageChanged', ask);
    unsubscribes.forEach(unsubscribe => unsubscribe());
  };
};
