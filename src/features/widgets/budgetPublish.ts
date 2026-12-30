import {i18n} from '../../i18n';
import {hasBoards, writeBoard} from '../../data/boards';
import {getCurrencyByUserId} from '../../data/services/currencyService';
import {observeSummaryInputs} from '../../data/services/periodSummaryService';
import {observeTables} from '../../data/services/tableChanges';
import {getAllUsers} from '../../data/services/userService';
import {budgetStatus} from '../../domain/budgetMath';
import {dayNumberIn, daysIn, daysOf} from '../../domain/period';
import {afterInteractions} from '../../platform/afterInteractions';
import {appLockPreference} from '../../platform/appLockPreference';
import {appendErrorLog} from '../../platform/errorLog';
import {formatAmountWithSymbol, formatCurrency} from '../../platform/numberFormat';
import {whenSettled} from '../../platform/settled';
import {widgetAmountsPreference} from '../../platform/widgetPreferences';
import {subscribeMonthStartDay} from '../../pro/monthStart';
import {subscribeAppliedPro} from '../../pro/proGate';
import {accentPreference} from '../../ui/accentPreference';
import {ownColorsPreference} from '../../ui/ownColors';
import {widgetFaces} from './face';
import {readMonthNow} from './monthNow';

/**
 * Keeps the home-screen budget in step with the data (Spent): what is left of the month and of today, one
 * JSON snapshot after every change, debounced. Each day to the month's end has its own line, for what is left
 * is spread over fewer days every morning, also while the app stays closed. With amounts hidden, or the app
 * locked, no figure is in it, nor how full the ring is.
 */

/** After the money widget, whose reads these are. */
const DEBOUNCE_MS = 700;

const computeBudget = async (now: Date): Promise<string> => {
  const t = i18n.t.bind(i18n);
  const [user] = await getAllUsers();
  const [month, currency] = user
    ? await Promise.all([readMonthNow(user, now), getCurrencyByUserId(user.id)])
    : [null, undefined];
  const money = (amount: number): string =>
    currency?.code
      ? formatAmountWithSymbol(amount, currency.code)
      : `${currency?.symbol ?? ''}${formatCurrency(amount)}`;
  const hidden = appLockPreference.get() || !widgetAmountsPreference.get();
  const budget = month?.budget ?? null;
  const dayLine = (day: string) => {
    if (month === null || budget === null) {
      return [];
    }
    const {exceeded, over, free, dailyLeft, fill} = budgetStatus({
      budget,
      spent: month.month.spent,
      spentToday: day === month.todayKey ? month.today.spent : 0,
      dayOfMonth: dayNumberIn(month.period, day),
      daysInMonth: daysIn(month.period),
      isCurrentMonth: true,
      billsStillDue: month.billsStillDue,
    });
    return [
      {
        day,
        title: exceeded ? t('boards.over') : t('boards.left'),
        figure: money(exceeded ? over : free),
        // Past the month's budget a day has none of its own.
        note: exceeded
          ? ''
          : dailyLeft < 0
            ? t('boards.overToday', {amount: money(-dailyLeft)})
            : t('boards.leftToday', {amount: money(dailyLeft)}),
        spent: fill / 100,
        over: exceeded,
      },
    ];
  };
  return JSON.stringify({
    ready: user !== undefined,
    hidden,
    budget: budget !== null,
    days:
      hidden || month === null
        ? []
        : daysOf(month.period)
            .filter(day => day >= month.todayKey)
            .flatMap(dayLine),
    ...widgetFaces(),
    words: {
      left: t('boards.left'),
      mask: t('widget.hidden'),
      hidden: t('boards.budgetHidden'),
      noBudget: t('boards.noBudget'),
      openToSee: t('habitWidget.openToSee'),
    },
  });
};

const publishBudget = async (): Promise<void> => {
  try {
    writeBoard('budget', await computeBudget(new Date()));
  } catch (error) {
    appendErrorLog(error, false); // the widget keeps what it showed
  }
};

/** Starts keeping the budget widget current; returns the stop function. */
export const startBudgetWidget = (): (() => void) => {
  if (!hasBoards()) {
    return () => undefined;
  }
  const ask = (): void => publishing.ask();
  const publishing: ReturnType<typeof whenSettled> = whenSettled(
    () => {
      void publishBudget();
    },
    DEBOUNCE_MS,
    ask,
  );
  const changes = [observeSummaryInputs(), observeTables(['budgets', 'recurring_rules', 'currencies', 'users'])].map(
    table => table.subscribe(ask),
  );
  i18n.on('languageChanged', ask);
  const unsubscribes = [
    ...[accentPreference, ownColorsPreference, appLockPreference, widgetAmountsPreference].map(preference =>
      preference.subscribe(ask),
    ),
    subscribeMonthStartDay(ask),
    subscribeAppliedPro(ask),
  ];
  const idle = afterInteractions(ask);
  return () => {
    idle.cancel();
    changes.forEach(change => change.unsubscribe());
    publishing.stop();
    i18n.off('languageChanged', ask);
    unsubscribes.forEach(unsubscribe => unsubscribe());
  };
};
