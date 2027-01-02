import type {ThemeMode} from '../ui/context/ThemeContext';
import type {WeekStartDay} from '../platform/weekStart';
import type {GoOnChoice} from '../platform/timerPreferences';
import React from 'react';
import {registerSheet, type SheetDefinition, type SheetProps} from 'react-native-actions-sheet';
import {IconPickerSheet} from '../features/categories/sheets/IconPickerSheet';
import {ColorPickerSheet} from '../features/categories/sheets/ColorPickerSheet';
import {CategoryMergeSheet} from '../features/categories/sheets/CategoryMergeSheet';
import {DatePickerSheet} from '../ui/sheets/DatePickerSheet';
import {CurrencyPickerSheet} from '../features/settings/sheets/CurrencyPickerSheet';
import {ChangeNameSheet} from '../ui/sheets/ChangeNameSheet';
import {MonthYearPickerSheet} from '../ui/sheets/MonthYearPickerSheet';
import {ThemePickerSheet} from '../features/settings/sheets/ThemePickerSheet';
import {TimerAskPickerSheet} from '../features/settings/sheets/TimerAskPickerSheet';
import {AppKindSheet} from '../features/time/sheets/AppKindSheet';
import type {AppKind} from '../domain/appKinds';
import {TimerGoOnPickerSheet} from '../features/settings/sheets/TimerGoOnPickerSheet';
import {WeekStartPickerSheet} from '../features/settings/sheets/WeekStartPickerSheet';
import {MonthStartPickerSheet} from '../features/settings/sheets/MonthStartPickerSheet';
import {LanguagePickerSheet} from '../features/settings/sheets/LanguagePickerSheet';
import {BudgetSheet} from '../ui/sheets/BudgetSheet';
import type {BudgetScopeList} from '../domain/budgetScopes';
import {RowActionsSheet} from '../ui/sheets/RowActionsSheet';
import {PdfShareSheet} from '../ui/sheets/PdfShareSheet';
import {ListSortSheet} from '../features/spending/sheets/ListSortSheet';
import {UpgradeSheet} from '../features/pro/sheets/UpgradeSheet';
import {ProEndedSheet} from '../features/pro/sheets/ProEndedSheet';
import {AccountPickerSheet} from '../ui/sheets/AccountPickerSheet';
import {DuringPickerSheet} from '../ui/sheets/DuringPickerSheet';
import type {TimeEntryData} from '../domain/time';
import {HabitDaySheet} from '../features/habits/sheets/HabitDaySheet';
import type {DaySaid} from '../features/habits/hooks/useHabitTicking';
import type {HabitData, HabitEntryData} from '../domain/habits';
import {DiaryLabelsSheet} from '../features/diary/sheets/DiaryLabelsSheet';
import {EditHeadingsSheet} from '../features/money/sheets/EditHeadingsSheet';
import type {EditableHeading} from '../features/money/hooks/useEditHeadings';
import type {HeadingRows} from '../data/services/headingService';
import type {AccountSummary} from '../data/services/accountService';
import type {PickerGroup} from '../ui/accountPickerGroups';
import type {RowExtraAction} from '../ui/hooks/useRowActions';
import type {IconName} from '../ui/atoms/IconRegistry';
import type {CategoryData, IsoDay} from '../domain/types';
// Loaded at startup on purpose, and it must stay: see below.
import '../ui/molecules/CustomBottomSheet';

/**
 * Each sheet is registered as a function that names its component in its
 * body. With Metro's inline requires, a sheet's module (and everything it
 * imports: the icon grid, the currency list, the date picker) then loads the
 * first time it opens. Registering the components themselves evaluated all
 * twelve at startup (audit 2026-11-08 §8.3).
 *
 * The sheet machinery itself is NOT lazy: CustomBottomSheet, and through it
 * react-native-actions-sheet's ActionSheet view, load at startup through the
 * side-effect import above. When the first sheet to open was also the first
 * evaluation of that view (every sheet lazy, nothing else importing it),
 * release builds mounted the sheet and never showed it, and the invisible
 * sheet then swallowed taps (found on the emulator, 2026-11-09; jest cannot
 * reproduce it). `__tests__/unit/navigation/sheets.test.tsx` pins the import.
 */
registerSheet('icon-picker-sheet', (props: SheetProps<'icon-picker-sheet'>) => <IconPickerSheet {...props} />);
registerSheet('color-picker-sheet', (props: SheetProps<'color-picker-sheet'>) => <ColorPickerSheet {...props} />);
registerSheet('date-picker-sheet', (props: SheetProps<'date-picker-sheet'>) => <DatePickerSheet {...props} />);
registerSheet('currency-picker-sheet', (props: SheetProps<'currency-picker-sheet'>) => (
  <CurrencyPickerSheet {...props} />
));
registerSheet('change-name-sheet', (props: SheetProps<'change-name-sheet'>) => <ChangeNameSheet {...props} />);
registerSheet('month-year-picker-sheet', (props: SheetProps<'month-year-picker-sheet'>) => (
  <MonthYearPickerSheet {...props} />
));
registerSheet('theme-picker-sheet', (props: SheetProps<'theme-picker-sheet'>) => <ThemePickerSheet {...props} />);
registerSheet('week-start-picker-sheet', (props: SheetProps<'week-start-picker-sheet'>) => (
  <WeekStartPickerSheet {...props} />
));
registerSheet('timer-ask-picker-sheet', (props: SheetProps<'timer-ask-picker-sheet'>) => (
  <TimerAskPickerSheet {...props} />
));
registerSheet('timer-go-on-picker-sheet', (props: SheetProps<'timer-go-on-picker-sheet'>) => (
  <TimerGoOnPickerSheet {...props} />
));
registerSheet('app-kind-sheet', (props: SheetProps<'app-kind-sheet'>) => <AppKindSheet {...props} />);
registerSheet('month-start-picker-sheet', (props: SheetProps<'month-start-picker-sheet'>) => (
  <MonthStartPickerSheet {...props} />
));
registerSheet('language-picker-sheet', (props: SheetProps<'language-picker-sheet'>) => (
  <LanguagePickerSheet {...props} />
));
registerSheet('budget-sheet', (props: SheetProps<'budget-sheet'>) => <BudgetSheet {...props} />);
registerSheet('row-actions-sheet', (props: SheetProps<'row-actions-sheet'>) => <RowActionsSheet {...props} />);
registerSheet('category-merge-sheet', (props: SheetProps<'category-merge-sheet'>) => <CategoryMergeSheet {...props} />);
registerSheet('list-sort-sheet', (props: SheetProps<'list-sort-sheet'>) => <ListSortSheet {...props} />);
registerSheet('upgrade-sheet', (props: SheetProps<'upgrade-sheet'>) => <UpgradeSheet {...props} />);
registerSheet('pro-ended-sheet', (props: SheetProps<'pro-ended-sheet'>) => <ProEndedSheet {...props} />);
registerSheet('account-picker-sheet', (props: SheetProps<'account-picker-sheet'>) => <AccountPickerSheet {...props} />);
registerSheet('during-picker-sheet', (props: SheetProps<'during-picker-sheet'>) => <DuringPickerSheet {...props} />);
registerSheet('habit-day-sheet', (props: SheetProps<'habit-day-sheet'>) => <HabitDaySheet {...props} />);
registerSheet('diary-labels-sheet', (props: SheetProps<'diary-labels-sheet'>) => <DiaryLabelsSheet {...props} />);
registerSheet('edit-headings-sheet', (props: SheetProps<'edit-headings-sheet'>) => <EditHeadingsSheet {...props} />);
registerSheet('pdf-share-sheet', (props: SheetProps<'pdf-share-sheet'>) => <PdfShareSheet {...props} />);

declare module 'react-native-actions-sheet' {
  interface Sheets {
    'list-sort-sheet': SheetDefinition;
    'upgrade-sheet': SheetDefinition;
    'pro-ended-sheet': SheetDefinition;
    'account-picker-sheet': SheetDefinition<{
      payload: {
        accounts?: AccountSummary[];
        selectedId?: string;
        onSelect?: (accountId: string) => void;
        /** Adds a first row, id '', for "no account" (the debt form). */
        noneLabel?: string;
        /** CU3: the headings to list the accounts under (ui/accountPickerGroups); left out, one flat list. */
        groups?: readonly PickerGroup[];
        /** CU3: today's balance by account id, shown at each row's end. */
        balances?: ReadonlyMap<string, number>;
      };
    }>;
    'during-picker-sheet': SheetDefinition<{
      payload: {
        entries: readonly TimeEntryData[];
        /** Null: nothing is picked. */
        selectedId: string | null;
        onSelect: (entryId: string | null) => void;
      };
    }>;
    'habit-day-sheet': SheetDefinition<{
      payload: {
        habit: HabitData;
        day: IsoDay;
        /** What was said of the day so far. */
        entry: HabitEntryData | undefined;
        onSay: (said: DaySaid) => void;
      };
    }>;
    'diary-labels-sheet': SheetDefinition<{
      payload: {
        /** The entry's own labels as the sheet opens. */
        chosen: readonly string[];
        /** Every label in use. */
        known: readonly string[];
        onChange: (labels: readonly string[]) => void;
      };
    }>;
    'icon-picker-sheet': SheetDefinition<{
      payload: {
        selectedIcon?: string;
        onSelect?: (icon: string) => void;
      };
    }>;
    'color-picker-sheet': SheetDefinition<{
      payload: {
        selectedColor?: string;
        onSelect?: (color: string) => void;
      };
    }>;
    'date-picker-sheet': SheetDefinition<{
      payload: {
        selectedDate?: string;
        minDate?: Date;
        maxDate?: Date;
        onSelect?: (date: Date) => void;
        /** An action under the wheel that removes the day ("No end date", F18); left out, none. */
        clearLabel?: string;
        onClear?: () => void;
      };
    }>;
    'currency-picker-sheet': SheetDefinition<{
      payload: {
        selectedCurrency?: {code: string; name: string; symbol: string};
        /** The sheet's name; left out, "Select currency" as in Settings. */
        title?: string;
        /** Codes listed before the rest. */
        first?: readonly string[];
        /** A tap picks and closes, with no Save: a choice within a form that is saved itself. */
        closeOnPick?: boolean;
        onSelect?: (currency: {code: string; name: string; symbol: string}) => void;
      };
    }>;
    'change-name-sheet': SheetDefinition<{
      payload: {
        currentName?: string;
        onUpdate?: (name: string) => void;
      };
    }>;
    'month-year-picker-sheet': SheetDefinition<{
      payload: {
        selectedMonth?: number;
        selectedYear?: number;
        availableYears?: number[];
        onSelect?: (monthIndex: number, year: number) => void;
        /** Pro: offers "Custom range" under the months, as one more choice of period. */
        onCustomRange?: () => void;
      };
    }>;
    'theme-picker-sheet': SheetDefinition<{
      payload: {
        currentTheme?: ThemeMode;
        onSelect?: (theme: ThemeMode) => void;
      };
    }>;
    'week-start-picker-sheet': SheetDefinition<{
      payload: {
        current?: WeekStartDay;
        onSelect?: (day: WeekStartDay) => void;
      };
    }>;
    'timer-ask-picker-sheet': SheetDefinition<{
      payload: {
        /** Hours; 0 for never. */
        current?: number;
        onSelect?: (hours: number) => void;
      };
    }>;
    'timer-go-on-picker-sheet': SheetDefinition<{
      payload: {
        current?: GoOnChoice;
        onSelect?: (choice: GoOnChoice) => void;
      };
    }>;
    'app-kind-sheet': SheetDefinition<{
      payload: {
        name: string;
        current?: AppKind;
        onSelect?: (kind: AppKind) => void;
      };
    }>;
    'month-start-picker-sheet': SheetDefinition<{
      payload: {
        current?: number;
        onSelect?: (day: number) => void;
      };
    }>;
    'language-picker-sheet': SheetDefinition<{
      payload: {
        currentLanguage?: string;
        onSelect?: (language: string) => void;
      };
    }>;
    'budget-sheet': SheetDefinition<{
      payload: {
        currencySymbol?: string;
        currencyCode?: string;
        monthLabel?: string;
        /** Overall first (categoryId ''), then one entry per active category. */
        scopes?: BudgetScopeList;
        initialCategoryId?: string;
        onSave?: (amount: number, everyMonth: boolean, categoryId?: string) => void;
        onRemove?: (isRecurring: boolean, categoryId?: string) => void;
      };
    }>;
    'edit-headings-sheet': SheetDefinition<{
      payload: {
        headings?: readonly EditableHeading[];
        /** Renames one heading; true when it was saved. */
        onRename?: (rows: HeadingRows, label: string) => Promise<boolean>;
        /** "New heading": opens the add form. */
        onNew?: () => void;
      };
    }>;
    /** PD2: what a report PDF holds, before it is shared. Closes with true for Share. */
    'pdf-share-sheet': SheetDefinition<{
      payload: {
        /** The entries the PDF names by title; 0 when it lists none. */
        count: number;
      };
      returnValue: boolean;
    }>;
    'row-actions-sheet': SheetDefinition<{
      payload: {
        title?: string;
        editLabel?: string;
        deleteLabel?: string;
        onEdit?: () => void;
        onDelete?: () => void;
        extraActions?: readonly RowExtraAction[];
        /** The two actions' icons when they are not edit and delete (a coming-up row: Paid, Skip). */
        editIcon?: IconName;
        deleteIcon?: IconName;
        /** The second action removes data, so it is drawn in `danger` (R6). False for Skip. Default true. */
        deleteRemoves?: boolean;
      };
    }>;
    'category-merge-sheet': SheetDefinition<{
      payload: {
        /** The category being deleted, as shown. */
        name?: string;
        /** How many entries and plans name it. */
        uses?: number;
        categories?: readonly CategoryData[];
        onSelect?: (categoryId: string) => void;
        /** Archive it instead (M14b): its entries stay where they are. */
        onArchive?: () => void;
      };
    }>;
  }
}
