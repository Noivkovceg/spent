import {nanoid} from 'nanoid';
import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';
import {Habit} from '../database/models/Habit';
import {MonthGoal} from '../database/models/MonthGoal';
import {MonthReview} from '../database/models/MonthReview';
import {TimeGoal} from '../database/models/TimeGoal';
import {assertUserId} from './assertUserId';
import {assertNumber, assertPlanCategory, assertText, named, refuseIf} from './planRules';
import {oneOf} from '../../domain/oneOf';
import {isYearMonth} from '../../domain/dates';
import {CATEGORY_SORT_STEP} from '../../domain/categoryOrder';
import {BOUNDS} from '../../domain/habits';
import {GOAL_KINDS, type MonthGoalData, type MonthReviewData, type TimeGoalData} from '../../domain/goals';

/** Budgets for time, the changes to make in a month, and the month's review (schema v8). */

export type TimeGoalFields = Pick<TimeGoalData, 'title' | 'categoryId' | 'kind' | 'minutes'>;
export type MonthGoalFields = Omit<MonthGoalData, 'id' | 'userId' | 'month' | 'doneAt' | 'sortOrder'>;

const timeGoalsOf = () => database.get<TimeGoal>('time_goals');
const monthGoalsOf = () => database.get<MonthGoal>('month_goals');
const reviewsOf = () => database.get<MonthReview>('month_reviews');

const toTimeGoalData = (goal: TimeGoal): TimeGoalData => ({
  id: goal.id,
  userId: goal.userId,
  title: goal.title,
  categoryId: goal.categoryId || null,
  kind: oneOf(BOUNDS, goal.kind),
  minutes: goal.minutes,
});

const toMonthGoalData = (goal: MonthGoal): MonthGoalData => ({
  id: goal.id,
  userId: goal.userId,
  month: goal.month,
  kind: oneOf(GOAL_KINDS, goal.kind),
  direction: oneOf(BOUNDS, goal.direction),
  title: goal.title,
  categoryId: goal.categoryId || null,
  habitId: goal.habitId || null,
  target: goal.target,
  baseline: goal.baseline,
  doneAt: goal.doneAt ?? null,
  sortOrder: goal.sortOrder,
});

const toReviewData = (review: MonthReview): MonthReviewData => ({
  id: review.id,
  userId: review.userId,
  month: review.month,
  wentWell: review.wentWell,
  toChange: review.toChange,
  finishedAt: review.finishedAt ?? null,
});

const assertTimeGoal = async (userId: string, fields: Partial<TimeGoalFields>): Promise<void> => {
  assertText(fields.title);
  assertNumber(fields.minutes, 1);
  await assertPlanCategory(userId, fields.categoryId);
};

/** Adds a budget for time. It is about a category or a title, never nothing. Returns its id. */
export const createTimeGoal = async (userId: string, fields: TimeGoalFields): Promise<string> => {
  assertUserId(userId, 'time goal');
  const id = nanoid(24);
  await database.write(async () => {
    refuseIf(fields.title.trim() === '' && !fields.categoryId, 'noTitle');
    await assertTimeGoal(userId, fields);
    await timeGoalsOf().create(goal => {
      goal._raw.id = id;
      goal.userId = userId;
      Object.assign(goal, fields, {title: fields.title.trim()});
    });
  });
  return id;
};

export const updateTimeGoal = async (goalId: string, patch: Partial<TimeGoalFields>): Promise<void> => {
  const fields = named(patch);
  await database.write(async () => {
    const goal = await timeGoalsOf().find(goalId);
    await assertTimeGoal(goal.userId, fields);
    if (Object.keys(fields).length > 0) {
      await goal.update(g => Object.assign(g, fields));
    }
  });
};

export const deleteTimeGoal = async (goalId: string): Promise<void> => {
  await database.write(async () => {
    const goal = await timeGoalsOf().find(goalId);
    await goal.destroyPermanently();
  });
};

export const getTimeGoals = async (userId: string): Promise<TimeGoalData[]> =>
  (await timeGoalsOf().query(Q.where('user_id', userId), Q.sortBy('created_at', Q.asc)).fetch()).map(toTimeGoalData);

const assertMonthGoal = async (userId: string, fields: Partial<MonthGoalFields>): Promise<void> => {
  assertText(fields.title);
  assertNumber(fields.target);
  assertNumber(fields.baseline);
  await assertPlanCategory(userId, fields.categoryId);
  if (fields.habitId) {
    const mine = await database
      .get<Habit>('habits')
      .query(Q.where('id', fields.habitId), Q.where('user_id', userId))
      .fetchCount();
    refuseIf(mine === 0, 'notAHabit');
  }
};

/** Adds a change to make in `month` ('YYYY-MM'), last in its list. Returns its id. */
export const createMonthGoal = async (userId: string, month: string, fields: MonthGoalFields): Promise<string> => {
  assertUserId(userId, 'goal');
  const id = nanoid(24);
  await database.write(async () => {
    refuseIf(!isYearMonth(month), 'notADay');
    // The phone as a whole needs no name.
    refuseIf(fields.kind !== 'screen' && !fields.title.trim() && !fields.categoryId && !fields.habitId, 'noTitle');
    await assertMonthGoal(userId, fields);
    const [last] = await monthGoalsOf()
      .query(Q.where('user_id', userId), Q.where('month', month), Q.sortBy('sort_order', Q.desc), Q.take(1))
      .fetch();
    await monthGoalsOf().create(goal => {
      goal._raw.id = id;
      goal.userId = userId;
      goal.month = month;
      Object.assign(goal, fields, {title: fields.title.trim()});
      goal.doneAt = null;
      goal.sortOrder = (last?.sortOrder ?? 0) + CATEGORY_SORT_STEP;
    });
  });
  return id;
};

export const updateMonthGoal = async (goalId: string, patch: Partial<MonthGoalFields>): Promise<void> => {
  const fields = named(patch);
  await database.write(async () => {
    const goal = await monthGoalsOf().find(goalId);
    await assertMonthGoal(goal.userId, fields);
    if (Object.keys(fields).length > 0) {
      await goal.update(g => Object.assign(g, fields));
    }
  });
};

/** Ticks a month's goal off, or opens it again. */
export const setMonthGoalDone = async (goalId: string, done: boolean, now: number = Date.now()): Promise<void> => {
  await database.write(async () => {
    const goal = await monthGoalsOf().find(goalId);
    await goal.update(g => {
      g.doneAt = done ? now : null;
    });
  });
};

export const deleteMonthGoal = async (goalId: string): Promise<void> => {
  await database.write(async () => {
    const goal = await monthGoalsOf().find(goalId);
    await goal.destroyPermanently();
  });
};

export const getMonthGoals = async (userId: string, month: string): Promise<MonthGoalData[]> =>
  (
    await monthGoalsOf()
      .query(Q.where('user_id', userId), Q.where('month', month), Q.sortBy('sort_order', Q.asc))
      .fetch()
  ).map(toMonthGoalData);

/** Writes the user's words about a month; a month has one review. */
export const updateMonthReview = async (
  userId: string,
  month: string,
  patch: Partial<Pick<MonthReviewData, 'wentWell' | 'toChange' | 'finishedAt'>>,
): Promise<void> => {
  assertUserId(userId, 'review');
  const fields = named(patch);
  await database.write(async () => {
    refuseIf(!isYearMonth(month), 'notADay');
    assertText(fields.wentWell, true);
    assertText(fields.toChange, true);
    const [review] = await reviewsOf().query(Q.where('user_id', userId), Q.where('month', month)).fetch();
    if (review) {
      if (Object.keys(fields).length > 0) {
        await review.update(r => Object.assign(r, fields));
      }
      return;
    }
    await reviewsOf().create(r => {
      r.userId = userId;
      r.month = month;
      Object.assign(r, {wentWell: '', toChange: '', finishedAt: null}, fields);
    });
  });
};

export const getMonthReview = async (userId: string, month: string): Promise<MonthReviewData | null> => {
  const [review] = await reviewsOf().query(Q.where('user_id', userId), Q.where('month', month)).fetch();
  return review ? toReviewData(review) : null;
};
