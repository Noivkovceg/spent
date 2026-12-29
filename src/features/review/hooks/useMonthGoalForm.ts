import {useCallback, useMemo, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useAppSelector} from '../../../store/hooks';
import {selectActiveCategories, selectCategoryData} from '../../../store/slices/categoryDataSlice';
import {selectUserId} from '../../../store/slices/userIdSlice';
import {createMonthGoal, deleteMonthGoal, getTimeGoals, updateMonthGoal} from '../../../data/services/goalService';
import {getGoalRows} from '../../../data/services/reviewService';
import type {WatchedTable} from '../../../data/services/tableChanges';
import {
  commonTitles,
  goalSaving,
  goalsNow,
  isAbout,
  startingDirection,
  startingTarget,
  steppedTarget,
  subjectFacts,
  windowOf,
  type GoalRows,
} from '../../../domain/goalProgress';
import type {GoalKind, MonthGoalData} from '../../../domain/goals';
import {distinctTitles} from '../../../domain/titleGroups';
import type {Bound} from '../../../domain/habits';
import {appTotals} from '../../../domain/screenTime';
import {MAX_AMOUNT} from '../../../domain/limits';
import {shiftPeriodKey} from '../../../domain/period';
import {useDialog} from '../../../ui/context/DialogContext';
import {leaveSaved} from '../../../ui/hooks/useDiscardGuard';
import {useMonthPeriod} from '../../../ui/hooks/useMonthStartDay';
import {useReportSaveFailure} from '../../../ui/hooks/useReportFailure';
import {useFreshRead} from '../../../ui/hooks/useFreshRead';

/** What a new goal opens with: what the review found, or nothing. */
export interface GoalOpening {
  kind?: GoalKind;
  title?: string;
  categoryId?: string;
  habitId?: string;
  baseline?: number;
}

type About = 'one' | 'category';

const TABLES: readonly WatchedTable[] = ['habits'];
/** How many names are offered under the field. */
const SUGGESTIONS = 6;
const NO_ROWS: GoalRows = {payments: [], refunds: [], entries: [], habits: [], habitEntries: [], screen: []};
const NOTHING = {spent: 0, times: 0, ms: 0};

/** State and save for one goal of `month`: `goal` null to make a new one. */
export const useMonthGoalForm = (month: string, goal: MonthGoalData | null, opening: GoalOpening) => {
  const {t} = useTranslation();
  const {showDialog} = useDialog();
  const userId = useAppSelector(selectUserId);
  const active = useAppSelector(selectActiveCategories);
  const all = useAppSelector(selectCategoryData);
  const last = useMonthPeriod(shiftPeriodKey(month, -1));
  const before = useMonthPeriod(shiftPeriodKey(month, -2));

  /** The two months before the goal's: what it starts from, and which way that was going. */
  const load = useCallback(async () => {
    const [rows, rowsBefore, timeGoals] = await Promise.all([
      getGoalRows(userId, last),
      getGoalRows(userId, before),
      getTimeGoals(userId),
    ]);
    return {rows, rowsBefore, timeGoals, now: Date.now()};
  }, [userId, last, before]);
  const read = useFreshRead(load, TABLES);
  const rows = read?.rows ?? NO_ROWS;

  const from: GoalOpening = goal
    ? {
        kind: goal.kind,
        title: goal.title,
        categoryId: goal.categoryId ?? undefined,
        habitId: goal.habitId ?? undefined,
        baseline: goal.baseline,
      }
    : opening;
  const opensOnWords = from.kind === 'words';
  const [kind, setKind] = useState<GoalKind>(from.kind ?? 'money');
  const [about, setAbout] = useState<About>(!from.title && from.categoryId ? 'category' : 'one');
  const [title, setTitle] = useState(
    opensOnWords || from.kind === 'habit' || from.kind === 'screen' ? '' : (from.title ?? ''),
  );
  const [words, setWords] = useState(opensOnWords ? (from.title ?? '') : '');
  const [categoryId, setCategoryId] = useState<string | null>(from.categoryId ?? null);
  const [habitId, setHabitId] = useState<string | null>(from.habitId ?? null);
  const [chosenDirection, setChosenDirection] = useState<Bound | null>(goal?.direction ?? null);
  /** The target the user set; null while it follows from last month. */
  const [chosenTarget, setChosenTarget] = useState<number | null>(goal && goal.kind !== 'money' ? goal.target : null);
  const [amount, setAmount] = useState<string | null>(goal?.kind === 'money' ? String(goal.target) : null);

  /** Another subject or another measure has another starting figure. */
  const startOver = () => {
    setChosenDirection(null);
    setChosenTarget(null);
    setAmount(null);
  };

  const [app, setApp] = useState(from.kind === 'screen' ? (from.title ?? '') : '');

  const subject = useMemo(
    () =>
      kind === 'screen'
        ? {title: app, categoryId: null}
        : about === 'one'
          ? {title: title.trim(), categoryId: null}
          : {title: '', categoryId},
    [kind, app, about, title, categoryId],
  );
  // The phone as a whole is a subject too: it needs no name.
  const named =
    kind === 'habit' ? habitId !== null : kind === 'screen' || subject.title !== '' || subject.categoryId !== null;

  /** What there was of it last month, and the month before that. */
  const lately = useMemo(() => {
    if (!read || !named) {
      return null;
    }
    const factsIn = (list: GoalRows, period: typeof last) => subjectFacts(subject, list, windowOf(period), read.now);
    const valueIn = (list: GoalRows, period: typeof last): number => {
      // The goal as it stands in the form, held against a month: the same count the review makes.
      const asGoal: MonthGoalData = {
        id: '',
        userId: '',
        month: '',
        direction: 'atLeast',
        target: 0,
        baseline: 0,
        doneAt: null,
        sortOrder: 0,
        kind,
        habitId,
        ...subject,
      };
      return goalsNow([asGoal], list, period, read.now)[0]?.value ?? 0;
    };
    const isRecorded = kind !== 'habit' && kind !== 'screen';
    const recorded = kind === 'time' ? read.rows.entries : read.rows.payments;
    return {
      /** What there was of it, by name: "Taxi" counts "Taxi to the market" too, and the user should see that it does. */
      titles: isRecorded && subject.title !== '' ? distinctTitles(recorded.filter(row => isAbout(subject, row))) : [],
      facts: isRecorded ? factsIn(read.rows, last) : NOTHING,
      value: valueIn(read.rows, last),
      valueBefore: valueIn(read.rowsBefore, before),
    };
  }, [read, named, subject, kind, habitId, last, before]);

  const baseline = lately?.value ?? (kind === from.kind ? (from.baseline ?? 0) : 0);
  // A weekly goal it falls under already says which way the user wants it to go.
  const weekly = kind === 'time' ? read?.timeGoals.find(one => named && isAbout(one, subject)) : undefined;
  const direction =
    chosenDirection ?? weekly?.kind ?? startingDirection(kind, baseline, lately?.valueBefore ?? baseline);
  const start = startingTarget(kind, direction, baseline);
  const amountText = amount ?? (start > 0 ? String(start) : '');
  const target = kind === 'money' ? Number(amountText || Number.NaN) : kind === 'words' ? 0 : (chosenTarget ?? start);

  const isComplete =
    kind === 'words'
      ? words.trim() !== ''
      : named &&
        Number.isFinite(target) &&
        target <= MAX_AMOUNT &&
        // "At least nothing" is no goal; "at most nothing" is one.
        (direction === 'atMost' ? target >= 0 : target > 0);

  const suggestions = useMemo(
    () =>
      read && (kind === 'money' || kind === 'count' || kind === 'time')
        ? commonTitles(kind, read.rows, windowOf(last), read.now, SUGGESTIONS)
        : [],
    [read, kind, last],
  );
  /** The apps that took the most last month, and the goal's own. */
  const apps = useMemo(
    () =>
      [...new Set([...(app === '' ? [] : [app]), ...appTotals(read?.rows.screen ?? []).map(one => one.name)])].slice(
        0,
        SUGGESTIONS,
      ),
    [read, app],
  );
  const habits = rows.habits.filter(habit => habit.archivedAt === null || habit.id === habitId);

  const reportSaveFailure = useReportSaveFailure('review.saveFailed');
  const saving = useRef(false);
  const save = async () => {
    if (!isComplete || saving.current) {
      return;
    }
    saving.current = true;
    /** The category its thing was last put in: it lends the goal its colour. */
    const categoryOfTitle = () =>
      [...rows.payments, ...rows.entries].filter(row => row.categoryId !== null && isAbout(subject, row)).pop()
        ?.categoryId ??
      from.categoryId ??
      null;
    const fields = {
      kind,
      direction,
      title:
        kind === 'words'
          ? words.trim()
          : kind === 'habit'
            ? // Kept beside the habit, so the goal still has a name once the habit is deleted.
              (habits.find(habit => habit.id === habitId)?.title ?? from.title ?? '')
            : subject.title,
      categoryId:
        kind === 'words' || kind === 'habit' || kind === 'screen'
          ? null
          : about === 'category'
            ? categoryId
            : categoryOfTitle(),
      habitId: kind === 'habit' ? habitId : null,
      target,
      baseline,
    };
    try {
      if (goal) {
        await updateMonthGoal(goal.id, fields);
      } else {
        await createMonthGoal(userId, month, fields);
      }
    } catch (error) {
      saving.current = false;
      await reportSaveFailure(error);
      return;
    }
    leaveSaved();
  };

  const remove = async () => {
    if (!goal) {
      return;
    }
    const confirmed = await showDialog({
      type: 'warning',
      tone: 'danger',
      message: t('review.deleteGoalConfirm'),
      okLabel: t('common.delete'),
    });
    if (!confirmed) {
      return;
    }
    try {
      await deleteMonthGoal(goal.id);
    } catch (error) {
      await reportSaveFailure(error);
      return;
    }
    leaveSaved();
  };

  return {
    kind,
    chooseKind: (next: GoalKind) => {
      setKind(next);
      startOver();
    },
    about,
    chooseAbout: (next: About) => {
      setAbout(next);
      startOver();
    },
    title,
    changeTitle: (next: string) => {
      setTitle(next);
      startOver();
    },
    suggestions,
    words,
    setWords,
    categories: active,
    category: all.find(category => category.id === categoryId),
    chooseCategory: (id: string) => {
      setCategoryId(id);
      startOver();
    },
    apps,
    app,
    chooseApp: (name: string) => {
      setApp(name);
      startOver();
    },
    habits,
    /** False until the habits are read: "you have none" must not flash by. */
    habitsKnown: read !== null,
    habitId,
    chooseHabit: (id: string) => {
      setHabitId(id);
      startOver();
    },
    direction,
    chooseDirection: (next: Bound) => {
      setChosenDirection(next);
      setChosenTarget(null);
      setAmount(null);
    },
    amount: amountText,
    changeAmount: setAmount,
    target,
    step: (by: -1 | 1) => {
      if (kind !== 'money' && kind !== 'words') {
        setChosenTarget(steppedTarget(kind, direction, target, by));
      }
    },
    /** What the user set by hand, for the question before leaving: a starting figure that moves is no change. */
    touched: {direction: chosenDirection, target: chosenTarget, amount},
    named,
    /** What there was last month: its days, its count, and under which titles. Null until it is about something. */
    last: lately && {period: last, ...lately.facts, value: lately.value, titles: lately.titles},
    saves: lately && isComplete ? goalSaving({kind, direction, target}, lately.facts) : null,
    isComplete,
    save,
    remove,
  };
};
