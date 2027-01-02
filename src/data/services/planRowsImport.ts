import {nanoid} from 'nanoid';
import type {Model} from '@nozbe/watermelondb';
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
import type {PlannedRows} from '../backup/import/planRowsPlan';
import {packLabels, packPhotos} from '../../domain/diary';
import {packApps, unpackSpans} from '../../domain/screenTime';
import type {IsoDay} from '../../domain/types';

interface Tools {
  userId: string;
  /** The new id of an expense category, by its name. */
  categoryId: (name: string | null) => string | null;
  /** Sets a record's own times inside its builder. */
  keepTimestamps: (record: Model, stamps: {createdAt: number; updatedAt: number}) => void;
}

/** The v8, v10, v11 and v13 rows of a restore, prepared for its one batch. Every id is made anew. */
export const preparePlanRows = (plan: PlannedRows, {userId, categoryId, keepTimestamps}: Tools): Model[] => {
  const rules = new Map(plan.blockRules.map(rule => [rule.ref, nanoid(24)]));
  const habits = new Map(plan.habits.map(habit => [habit.ref, nanoid(24)]));
  const idOf = (ids: Map<string, string>, ref: string | undefined): string | null =>
    ref === undefined ? null : (ids.get(ref) ?? null);
  return [
    ...plan.blockRules.map(row =>
      database.get<BlockRule>('block_rules').prepareCreate(rule => {
        rule._raw.id = rules.get(row.ref) ?? nanoid(24);
        rule.userId = userId;
        rule.title = row.title;
        rule.categoryId = categoryId(row.categoryName);
        rule.color = row.color;
        rule.days = row.days;
        rule.startMinute = row.startMinute;
        rule.endMinute = row.endMinute;
        rule.fromDay = row.fromDay;
        rule.untilDay = row.untilDay ?? null;
        keepTimestamps(rule, row);
      }),
    ),
    ...plan.blocks.map(row =>
      database.get<Block>('blocks').prepareCreate(block => {
        block.userId = userId;
        block.ruleId = idOf(rules, row.rule);
        block.title = row.title;
        block.categoryId = categoryId(row.categoryName);
        block.color = row.color;
        block.day = row.day;
        block.startAt = row.startAt;
        block.endAt = row.endAt;
        block.skipped = row.skipped;
        keepTimestamps(block, row);
      }),
    ),
    ...plan.habits.map(row =>
      database.get<Habit>('habits').prepareCreate(habit => {
        habit._raw.id = habits.get(row.ref) ?? nanoid(24);
        habit.userId = userId;
        habit.title = row.title;
        habit.question = row.question;
        habit.note = row.note;
        habit.kind = row.kind;
        habit.unit = row.unit;
        habit.target = row.target;
        habit.targetKind = row.targetKind;
        habit.times = row.times;
        habit.perDays = row.perDays;
        habit.categoryId = categoryId(row.categoryName);
        habit.icon = row.icon ?? null;
        habit.color = row.color;
        habit.reminderMinute = row.reminderMinute ?? null;
        habit.reminderDays = row.reminderDays;
        habit.timerBy = row.timerBy;
        habit.timerTitle = row.timerTitle;
        habit.timerMinutes = row.timerMinutes;
        habit.takesMinutes = row.takesMinutes;
        habit.archivedAt = row.archivedAt ?? null;
        habit.sortOrder = row.sortOrder;
        keepTimestamps(habit, row);
      }),
    ),
    ...plan.habitEntries.map(row =>
      database.get<HabitEntry>('habit_entries').prepareCreate(entry => {
        entry.userId = userId;
        entry.habitId = habits.get(row.habit) ?? '';
        entry.day = row.day;
        entry.state = row.state;
        entry.value = row.value;
        entry.source = row.source;
        entry.note = row.note;
        keepTimestamps(entry, row);
      }),
    ),
    ...plan.timeGoals.map(row =>
      database.get<TimeGoal>('time_goals').prepareCreate(goal => {
        goal.userId = userId;
        goal.title = row.title;
        goal.categoryId = categoryId(row.categoryName);
        goal.kind = row.kind;
        goal.minutes = row.minutes;
        keepTimestamps(goal, row);
      }),
    ),
    ...plan.monthGoals.map(row =>
      database.get<MonthGoal>('month_goals').prepareCreate(goal => {
        goal.userId = userId;
        goal.month = row.month;
        goal.kind = row.kind;
        goal.direction = row.direction;
        goal.title = row.title;
        goal.categoryId = categoryId(row.categoryName);
        goal.habitId = idOf(habits, row.habit);
        goal.target = row.target;
        goal.baseline = row.baseline;
        goal.doneAt = row.doneAt ?? null;
        goal.sortOrder = row.sortOrder;
        keepTimestamps(goal, row);
      }),
    ),
    ...plan.monthReviews.map(row =>
      database.get<MonthReview>('month_reviews').prepareCreate(review => {
        review.userId = userId;
        review.month = row.month;
        review.wentWell = row.wentWell;
        review.toChange = row.toChange;
        review.finishedAt = row.finishedAt ?? null;
        keepTimestamps(review, row);
      }),
    ),
    ...plan.screenDays.map(row =>
      database.get<ScreenDayRow>('screen_days').prepareCreate(day => {
        day.userId = userId;
        day.day = row.day;
        day.ms = row.ms;
        day.unlocks = row.unlocks;
        day.spans = row.spans;
        const of = row.day as IsoDay; // the file's own check read it as one
        day.apps = packApps(
          of,
          row.apps.map(({spans, ...app}) => (spans === undefined ? app : {...app, spans: unpackSpans(of, spans)})),
        );
        keepTimestamps(day, row);
      }),
    ),
    ...plan.diaryEntries.map(row =>
      database.get<DiaryEntryRow>('diary_entries').prepareCreate(entry => {
        entry.userId = userId;
        entry.day = row.day;
        entry.minute = row.minute ?? null;
        entry.title = row.title;
        entry.body = row.body;
        entry.isList = row.isList;
        entry.color = row.color;
        entry.labels = packLabels(row.labels);
        entry.photos = packPhotos(row.photos);
        entry.pinned = row.pinned;
        entry.archivedAt = row.archivedAt ?? null;
        keepTimestamps(entry, row);
      }),
    ),
    ...plan.appKinds.map(row =>
      database.get<AppKindRow>('app_kinds').prepareCreate(known => {
        known.userId = userId;
        known.app = row.app;
        known.kind = row.kind;
        keepTimestamps(known, row);
      }),
    ),
  ];
};
