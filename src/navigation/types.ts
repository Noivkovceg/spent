import type {NavigatorScreenParams} from '@react-navigation/native';
import type {IsoDay} from '../domain/types';
import type {Figure} from '../domain/figures';
import type {DayMark, DayMeasure} from '../domain/goTogether';
import type {Period} from '../domain/period';
import type {AccountClass, AccountSide} from '../domain/accounts';
import type {GoalKind} from '../domain/goals';

/** The tabs: today's time and tasks, the days laid out, what it all adds up to, the habits, the month's money. */
export type TabParamList = {
  TodayScreen: undefined;
  /** `day`: the day to show; today when left out. */
  CalendarScreen: {day?: IsoDay} | undefined;
  /** `week`: a day of the week to open on Time; the page as it was left when there is none. */
  /** A week to open on Time, or the page about the phone. */
  ReportsScreen: {week: IsoDay} | {view: 'phone' | 'money'} | undefined;
  HabitsScreen: undefined;
  HomeScreen: undefined;
};

/**
 * Routes carry ids, never display copies (M19, v2.7.1): a name, amount or
 * colour passed along goes stale the moment it is edited elsewhere. Screens
 * read the current row.
 */
export type HomeStackParamList = {
  TabStack: NavigatorScreenParams<TabParamList>;
  SettingsScreen: undefined;
  // Reached from Money's shortcuts.
  DebtsScreen: undefined;
  CategoryScreen: undefined;
  /**
   * A stretch of time: one to correct (`entryId`), the timer just stopped (`finish`: "What was it?"),
   * or a new one typed in on `day`, between `startAt` and `endAt` when it fills a gap.
   */
  TimeEntryScreen: {entryId?: string; finish?: boolean; day?: IsoDay; startAt?: number; endAt?: number} | undefined;
  /** One activity or category over the last weeks or months (Stats, Time). */
  TimeDetailScreen: {
    of: 'all' | 'activity' | 'category';
    /** The title's key, or the category's id; '' for none. */
    key: string;
    title?: string;
    length: 'week' | 'month';
    back: number;
    /** A part of the week it is narrowed to (domain/when). */
    when?: string;
  };
  /** All the money, one thing paid for, one category, or what was paid during something timed (domain/moneyDetail). */
  MoneyDetailScreen: {
    of: 'all' | 'thing' | 'category' | 'during' | 'duringCategory';
    key: string;
    yearMonth: string;
    /** A part of the week it is narrowed to (domain/when). */
    when?: string;
  };
  /** One figure of Stats by itself: its weeks or months, its days, and what stands out (domain/figures). */
  FigureScreen: {figure: Figure; length: 'week' | 'month'; back: number; when?: string};
  /** The days behind one line of "Days that go together" (domain/goTogether). */
  TogetherScreen: {mark: DayMark; measure: DayMeasure; period: Period};
  /** One app: its days, its hours, and what was going on meanwhile (Stats, Phone; Calendar). */
  AppUseScreen: {app: string; name: string};
  /** Everything by a word: spending, time, tasks and money in. */
  SearchScreen: undefined;
  /** The diary: everything written, month by month. */
  DiaryScreen: undefined;
  /** One entry: one to read and change, or a new one on `day` (today) at `minute`. */
  DiaryEntryScreen: {entryId?: string; day?: IsoDay; minute?: number} | undefined;
  /** Something to do: one to change, or a new one. */
  TaskScreen: {taskId?: string; plannedDay?: IsoDay; startMinute?: number; title?: string} | undefined;
  /** Everything there is to do, by day. */
  TasksScreen: undefined;
  /** The weekly schedule of time blocks. */
  WeekPlanScreen: undefined;
  /** One line of it: one to change, or a new one, on a weekday and from a time when it was drawn on the calendar. */
  BlockRuleScreen: {ruleId?: string; weekday?: number; startMinute?: number} | undefined;
  /** A block on one day: a stored one (`blockId`), the schedule's (`ruleId`) to correct, or a new one. */
  BlockScreen: {day: IsoDay; blockId?: string; ruleId?: string; startMinute?: number};
  HabitScreen: {habitId: string};
  HabitFormScreen: {habitId?: string} | undefined;
  LoopImportScreen: undefined;
  /** `month`: 'YYYY-MM', the month looked back on; the one before this when left out. */
  MonthReviewScreen: {month?: string} | undefined;
  /** The year looked back on; this one when left out. */
  YearReviewScreen: {year?: number} | undefined;
  /** A goal for `month`: one to change, or a new one, filled in from what the review found. */
  MonthGoalScreen: {
    month: string;
    goalId?: string;
    kind?: GoalKind;
    title?: string;
    categoryId?: string;
    habitId?: string;
    baseline?: number;
  };
  TimeGoalScreen: {goalId?: string} | undefined;
  DiagnosticsScreen: undefined;
  /** What leaves this device (P5-B1): a pushed page from Settings, once a dialog. */
  WhatLeavesScreen: undefined;
  /** Licences (C-24): the bundled notices of zero, its libraries and its font; a pushed page from Settings. */
  LicencesScreen: undefined;
  /** Updates (Spent, 3.2): whether GitHub has a newer Spent; a pushed page from Settings and Today's card. */
  UpdatesScreen: undefined;
  ColorsScreen: undefined;
  /** "What's new in 3.0": opened once by the app itself, on an install that updated from before 3.0. */
  WhatsNewScreen: undefined;
  AddTransactionsScreen: undefined;
  /** The quick-add sheet over the app (zero://quick): which entry, and a widget chip's category. */
  /** `amount` and `title`: "Add again" opens the sheet filled in (validated in linking.ts). */
  QuickAddScreen:
    {kind?: 'expense' | 'income'; categoryId?: string; amount?: string; title?: string; accountId?: string} | undefined;
  UpdateTransactionScreen: {expenseId: string};
  /** Records (no refundId) or edits money that came back on an expense. */
  RefundScreen: {expenseId: string; refundId?: string};
  /** `yearMonth`: the month the Money tab showed; the date defaults into it. */
  AddIncomeScreen: {yearMonth?: string};
  UpdateIncomeScreen: {incomeId: string};
  /** `kind` 'income': a money-in category (Pro, 3.0); otherwise an expense one. */
  AddCategoryScreen: {kind?: 'income'} | undefined;
  UpdateCategoryScreen: {categoryId: string};
  EverydayTransactionScreen: {isDate: IsoDay};
  /** A category's rows for a month, or (Reports' custom range) for any two days. */
  CategoryTransactionScreen:
    {categoryId: string; yearMonth: string} | {categoryId: string; range: {from: IsoDay; to: IsoDay}};
  AddDebtorScreen: undefined;
  IndividualDebtsScreen: {debtorId: string};
  AddDebtsScreen: {debtorId: string};
  UpdateDebtScreen: {debtId: string};
  UpdateDebtorScreen: {debtorId: string};
  /** Settle up with a person (board a-settle): paid back, or let go. Free and Pro. */
  SettleScreen: {debtorId: string};
  // Pro (3.0, plan P8). Mounted only while Pro is applied (ProStack.tsx, L8); names also in proLinks.ts.
  /** One account, or one person (a `debtors` row) read as an account (boards a-account, a-person). */
  /** What the user holds, account by account. */
  MoneyScreen: undefined;
  AccountScreen: {accountId: string} | {debtorId: string};
  /** No accountId: a new account. `side`: Held (from Money) or Owed (from Debts) chosen at the start. */
  /** `accountClass` (older callers): read as its side. */
  AccountFormScreen: {accountId?: string; side?: AccountSide; accountClass?: AccountClass} | undefined;
  /** No transferId: a new move (board a-move), From and To filled from the ids given. */
  /** A person in From or To (`fromDebtorId`, `toDebtorId`) makes it a borrow or a lend through the account. */
  /** `toAccountId` and `amount`: paying a card's bill starts with the card and what is owed filled in. */
  TransferScreen:
    | {
        transferId?: string;
        fromAccountId?: string;
        toAccountId?: string;
        fromDebtorId?: string;
        toDebtorId?: string;
        amount?: number;
        /** D6: a lend or borrow with a person, edited here (Pro; UpdateDebtScreen stays Free's form). */
        debtId?: string;
      }
    | undefined;
  /** `checkpointId`: open that check to edit it, with Remove this check at the foot (A1). */
  ReconcileScreen: {accountId: string; checkpointId?: string};
  NetWorthScreen: undefined;
  // Pro (3.0, plan P9).
  RecurringScreen: undefined;
  /** No ruleId: a new rule. */
  /** `fromEntryId`: the rule-made entry the edit was opened from; it and later ones follow the edit (REC-1). */
  RuleFormScreen: {ruleId?: string; fromEntryId?: string} | undefined;
  /** The occurrence of a "varies" rule waiting for its amount. */
  ConfirmRecurringScreen: {ruleId: string; index: number};
  AutoBackupScreen: undefined;
  BackupPassphraseScreen: undefined;
  RangeReportScreen: undefined;
  TrendsScreen: undefined;
};

export type OnboardingStackParamList = {
  WelcomeScreen: undefined;
  ExistingUserScreen: undefined;
  PersonalizeScreen: undefined;
  PickCategoriesScreen: undefined;
  ChooseCurrencyScreen: undefined;
};
