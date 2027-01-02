import {Q, type Model} from '@nozbe/watermelondb';
import {periodFor} from '../../domain/period';
import {database} from '../database/database';
import type {AppKindRow} from '../database/models/AppKindRow';
import type {Block} from '../database/models/Block';
import type {BlockRule} from '../database/models/BlockRule';
import type {DiaryEntryRow} from '../database/models/DiaryEntryRow';
import type {Habit} from '../database/models/Habit';
import type {HabitEntry} from '../database/models/HabitEntry';
import type {MonthGoal} from '../database/models/MonthGoal';
import type {MonthReview} from '../database/models/MonthReview';
import type {ScreenDayRow} from '../database/models/ScreenDayRow';
import type {TimeGoal} from '../database/models/TimeGoal';
import type {ExportDraft} from '../backup/export/format';
import {inFixedOrder} from '../backup/export/fixedOrder';
import {APP_KINDS} from '../../domain/appKinds';
import {BOUNDS, HABIT_KINDS, HABIT_SOURCES, HABIT_STATES, TIMER_LINKS} from '../../domain/habits';
import {DIARY_COLORS, unpackLabels, unpackPhotos} from '../../domain/diary';
import {GOAL_KINDS} from '../../domain/goals';
import {oneOf} from '../../domain/oneOf';
import {packSpans, unpackApps} from '../../domain/screenTime';
import type {IsoDay} from '../../domain/types';

/** The v8 lists of a backup: blocks, habits, goals and reviews; v10's screen time; v11's diary; and v13's apps. */
type PlanRows = Pick<
  ExportDraft,
  | 'blockRules'
  | 'blocks'
  | 'habits'
  | 'habitEntries'
  | 'timeGoals'
  | 'monthGoals'
  | 'monthReviews'
  | 'screenDays'
  | 'diaryEntries'
  | 'appKinds'
>;

const all = <T extends Model>(table: string): Promise<T[]> =>
  database.get<T>(table).query(Q.sortBy('created_at', Q.asc)).fetch();

const timesOf = (row: {createdAt: Date; updatedAt: Date}) => ({
  createdAt: row.createdAt.getTime(),
  updatedAt: row.updatedAt.getTime(),
});

/** `categoryOf` names a row's category as the rest of the file does. */
export const readPlanRows = async (
  categoryOf: (categoryId: string | null) => {name: string} | undefined,
): Promise<PlanRows> => {
  const [rules, blocks, habits, habitEntries, timeGoals, monthGoals, monthReviews, screenDays, diary, appKinds] =
    await Promise.all([
      all<BlockRule>('block_rules'),
      all<Block>('blocks'),
      all<Habit>('habits'),
      all<HabitEntry>('habit_entries'),
      all<TimeGoal>('time_goals'),
      all<MonthGoal>('month_goals'),
      all<MonthReview>('month_reviews'),
      all<ScreenDayRow>('screen_days'),
      all<DiaryEntryRow>('diary_entries'),
      all<AppKindRow>('app_kinds'),
    ]);

  const ruleRows = inFixedOrder(
    rules.map(rule => ({
      id: rule.id,
      body: {
        title: rule.title,
        category: categoryOf(rule.categoryId),
        color: rule.color,
        days: rule.days,
        startMinute: rule.startMinute,
        endMinute: rule.endMinute,
        fromDay: rule.fromDay,
        untilDay: rule.untilDay || undefined,
        ...timesOf(rule),
      },
    })),
    rule => rule.body.startMinute,
  );
  const ruleRef = new Map(ruleRows.map((rule, i) => [rule.id, `b${i + 1}`]));

  const habitRows = inFixedOrder(
    habits.map(habit => ({
      id: habit.id,
      body: {
        title: habit.title,
        question: habit.question,
        note: habit.note,
        kind: oneOf(HABIT_KINDS, habit.kind),
        unit: habit.unit,
        target: habit.target,
        targetKind: oneOf(BOUNDS, habit.targetKind),
        times: habit.times,
        perDays: habit.perDays,
        category: categoryOf(habit.categoryId),
        icon: habit.icon || undefined,
        color: habit.color,
        reminderMinute: habit.reminderMinute ?? undefined,
        reminderDays: habit.reminderDays,
        timerBy: oneOf(TIMER_LINKS, habit.timerBy),
        timerTitle: habit.timerTitle,
        timerMinutes: habit.timerMinutes,
        takesMinutes: habit.takesMinutes,
        archivedAt: habit.archivedAt ?? undefined,
        sortOrder: habit.sortOrder,
        ...timesOf(habit),
      },
    })),
    habit => habit.body.sortOrder,
  );
  const habitRef = new Map(habitRows.map((habit, i) => [habit.id, `h${i + 1}`]));

  const bodies = <T extends object>(rows: T[], by: (row: T) => number): T[] =>
    inFixedOrder(
      rows.map(body => ({body})),
      row => by(row.body),
    ).map(row => row.body);

  return {
    blockRules: ruleRows.map(rule => ({ref: ruleRef.get(rule.id) ?? '', ...rule.body})),
    blocks: bodies(
      blocks.map(block => ({
        rule: block.ruleId ? ruleRef.get(block.ruleId) : undefined,
        title: block.title,
        category: categoryOf(block.categoryId),
        color: block.color,
        day: block.day,
        startAt: block.startAt,
        endAt: block.endAt,
        skipped: block.skipped,
        ...timesOf(block),
      })),
      block => block.startAt,
    ),
    habits: habitRows.map(habit => ({ref: habitRef.get(habit.id) ?? '', ...habit.body})),
    // A day of a habit that no longer exists says nothing: it is left out.
    habitEntries: bodies(
      habitEntries.flatMap(entry => {
        const habit = habitRef.get(entry.habitId);
        return habit === undefined
          ? []
          : [
              {
                habit,
                day: entry.day,
                state: oneOf(HABIT_STATES, entry.state),
                value: entry.value,
                source: oneOf(HABIT_SOURCES, entry.source),
                note: entry.note,
                ...timesOf(entry),
              },
            ];
      }),
      entry => Date.parse(entry.day),
    ),
    timeGoals: bodies(
      timeGoals.map(goal => ({
        title: goal.title,
        category: categoryOf(goal.categoryId),
        kind: oneOf(BOUNDS, goal.kind),
        minutes: goal.minutes,
        ...timesOf(goal),
      })),
      goal => goal.createdAt,
    ),
    monthGoals: bodies(
      monthGoals.map(goal => ({
        month: goal.month,
        kind: oneOf(GOAL_KINDS, goal.kind),
        direction: oneOf(BOUNDS, goal.direction),
        title: goal.title,
        category: categoryOf(goal.categoryId),
        habit: goal.habitId ? habitRef.get(goal.habitId) : undefined,
        target: goal.target,
        baseline: goal.baseline,
        doneAt: goal.doneAt ?? undefined,
        sortOrder: goal.sortOrder,
        ...timesOf(goal),
      })),
      goal => goal.sortOrder,
    ),
    monthReviews: bodies(
      monthReviews.map(review => ({
        month: review.month,
        wentWell: review.wentWell,
        toChange: review.toChange,
        finishedAt: review.finishedAt ?? undefined,
        ...timesOf(review),
      })),
      review => Date.parse(periodFor(review.month).start),
    ),
    screenDays: bodies(
      screenDays.map(row => ({
        day: row.day,
        // The file says whole ms; a row's come from the clock, so they are.
        ms: Math.round(row.ms),
        unlocks: row.unlocks,
        spans: row.spans,
        apps: unpackApps(row.day as IsoDay, row.apps).map(({spans, ...app}) => ({
          ...app,
          ms: Math.round(app.ms),
          spans: spans && packSpans(row.day as IsoDay, spans),
        })),
        ...timesOf(row),
      })),
      row => Date.parse(row.day),
    ),
    diaryEntries: bodies(
      diary.map(entry => ({
        day: entry.day,
        minute: entry.minute ?? undefined,
        title: entry.title,
        body: entry.body,
        isList: entry.isList,
        color: oneOf(DIARY_COLORS, entry.color),
        labels: unpackLabels(entry.labels),
        photos: unpackPhotos(entry.photos),
        pinned: entry.pinned,
        archivedAt: entry.archivedAt ?? undefined,
        ...timesOf(entry),
      })),
      entry => Date.parse(entry.day) + (entry.minute ?? 0),
    ),
    appKinds: bodies(
      appKinds.map(row => ({app: row.app, kind: oneOf(APP_KINDS, row.kind), ...timesOf(row)})),
      row => row.createdAt,
    ),
  };
};
