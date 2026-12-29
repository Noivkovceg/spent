import type {LinkingOptions} from '@react-navigation/native';
import type {HomeStackParamList} from './types';
import {isCalendarDay, isIsoDay, isYearMonth, todayIsoDay} from '../domain/dates';
import {proAwareGetStateFromPath} from './proLinks';

/**
 * zero:// links (2.8): the home-screen widget's actions. Ids and kinds
 * only, never display data (M19). The add screens open ON TOP of the tab
 * stack (`initialRouteName`), so Back from a widget-opened form lands on Home
 * rather than leaving the app. The widget body is not a link: it opens zero
 * as the launcher icon does, back to whatever was on screen.
 *   zero://add        add an expense (the full form)
 *   zero://money/add  add money in (the full form); ?yearMonth=YYYY-MM starts its date in that
 *                     month, and anything else in that slot is dropped (any app can send a link)
 *   zero://quick?kind=expense|income&categoryId=…[&amount=…&title=…&accountId=…]
 *                     the quick-add sheet over the app (iOS widget taps); amount and title
 *                     fill it in ("Add again" from the Home Screen quick actions). Only a
 *                     plain amount ("20", "12.5") and a title of up to 50 characters (a note's limit;
 *                     an expense title is cut to 25 by the sheet) get through: any app can
 *                     send a link, and the sheet still waits for Save. accountId (an id only) saves
 *                     the copy on the repeated entry's account, else on the default (F34)
 *   zero://time?entryId=…[&finish=1]
 *                     a stretch of time to change; finish=1 asks "What was it?" (the timer widget, after
 *                     it stopped a timer with no name). An id only: it can open an entry, never change one
 *   zero://task?taskId=…, zero://habit?habitId=…, zero://habits, zero://review?month=YYYY-MM
 *                     what a reminder is about, opened from its notification. Ids and a month only
 *   zero://stats?view=money|phone, zero://stats?week=YYYY-MM-DD
 *                     a page of Stats, from the stats widgets: money, the phone, or the week that day is in on Time
 *   zero://tasks, zero://calendar[?day=YYYY-MM-DD], zero://money, zero://diary, zero://diary/write
 *                     the to-do list, a day of the calendar, Money, the diary and an empty page of it, from their widgets
 * Anything else opens the app where it was. So does a link to a Pro screen when Pro is not on:
 * the screen is not mounted then (law L8), and `proAwareGetStateFromPath` drops the link.
 */
/** A plain positive amount as typed ("20", "12.5"), else nothing. */
const parseQuickAmount = (value: string): string | undefined =>
  /^\d{1,12}(\.\d{1,6})?$/.test(value) && Number(value) > 0 ? value : undefined;

/**
 * The longest title a link may fill in: the longest field it can fill, a money-in note (50; the
 * link's parse never sees the kind). The sheet cuts an expense title to its own 25 (useQuickAdd).
 * Longer is cut, not refused; a longer one would fill in a field Save turns down with nothing said.
 */
const QUICK_TITLE_MAX = 50;

/** A title to fill in: trimmed and cut to length, nothing when empty. */
const parseQuickTitle = (value: string): string | undefined => {
  const title = value.trim().slice(0, QUICK_TITLE_MAX);
  return title.length > 0 ? title : undefined;
};

/** An id as the app makes them (letters, digits, _ and -), else nothing. */
const parseId = (value: string): string | undefined => (/^[A-Za-z0-9_-]{1,64}$/.test(value) ? value : undefined);

export const deepLinking: LinkingOptions<HomeStackParamList> = {
  prefixes: ['zero://'],
  getStateFromPath: proAwareGetStateFromPath(),
  config: {
    initialRouteName: 'TabStack',
    screens: {
      AddTransactionsScreen: 'add',
      AddIncomeScreen: {
        path: 'money/add',
        parse: {yearMonth: (value: string) => (isYearMonth(value) ? value : undefined)},
      },
      QuickAddScreen: {
        path: 'quick',
        parse: {amount: parseQuickAmount, title: parseQuickTitle, accountId: parseId},
      },
      TimeEntryScreen: {
        path: 'time',
        parse: {entryId: parseId, finish: (value: string) => value === '1'},
      },
      TaskScreen: {path: 'task', parse: {taskId: parseId}},
      TasksScreen: 'tasks',
      DiaryScreen: 'diary',
      DiaryEntryScreen: 'diary/write',
      HabitScreen: {path: 'habit', parse: {habitId: (value: string) => parseId(value) ?? ''}},
      MonthReviewScreen: {
        path: 'review',
        parse: {month: (value: string) => (isYearMonth(value) ? value : undefined)},
      },
      TabStack: {
        screens: {
          HabitsScreen: 'habits',
          HomeScreen: 'money',
          CalendarScreen: {
            path: 'calendar',
            parse: {day: (value: string) => (isCalendarDay(value) ? value : todayIsoDay())},
          },
          ReportsScreen: {
            path: 'stats',
            parse: {
              view: (value: string) => (value === 'phone' ? 'phone' : 'money'),
              week: (value: string) => (isIsoDay(value) ? value : todayIsoDay()),
            },
          },
        },
      },
    },
  },
};
