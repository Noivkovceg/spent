/** Budgets for time, a month's goals and its review (schema v8), on a real (LokiJS) database. */
import {database} from '../../../../src/data/database/database';
import {
  createMonthGoal,
  createTimeGoal,
  deleteMonthGoal,
  deleteTimeGoal,
  getMonthGoals,
  getMonthReview,
  getTimeGoals,
  updateMonthReview,
} from '../../../../src/data/services/goalService';

const TAXI = {
  kind: 'count',
  direction: 'atMost',
  title: 'Taxi',
  categoryId: null,
  habitId: null,
  target: 8,
  baseline: 14,
} as const;
beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});

it('a budget for time is about something and for some time', async () => {
  const id = await createTimeGoal('u1', {title: ' Study ', categoryId: null, kind: 'atLeast', minutes: 600});
  expect(await getTimeGoals('u1')).toMatchObject([{id, title: 'Study', kind: 'atLeast', minutes: 600}]);
  await expect(createTimeGoal('u1', {title: '', categoryId: null, kind: 'atLeast', minutes: 60})).rejects.toMatchObject(
    {
      rule: 'noTitle',
    },
  );
  await expect(createTimeGoal('u1', {title: 'x', categoryId: null, kind: 'atLeast', minutes: 0})).rejects.toMatchObject(
    {
      rule: 'notANumber',
    },
  );
  await deleteTimeGoal(id);
  expect(await getTimeGoals('u1')).toEqual([]);
});

it('a month keeps its own goals, in the order they were made', async () => {
  const id = await createMonthGoal('u1', '2027-01', TAXI);
  await createMonthGoal('u1', '2027-01', {...TAXI, title: 'Coffee'});
  await createMonthGoal('u1', '2027-02', {...TAXI, title: 'Bus'});
  expect((await getMonthGoals('u1', '2027-01')).map(goal => goal.title)).toEqual(['Taxi', 'Coffee']);
  await deleteMonthGoal(id);
  expect((await getMonthGoals('u1', '2027-01')).map(goal => goal.title)).toEqual(['Coffee']);
  await expect(createMonthGoal('u1', 'January', TAXI)).rejects.toMatchObject({rule: 'notADay'});
  await expect(createMonthGoal('u1', '2027-01', {...TAXI, habitId: 'nobody'})).rejects.toMatchObject({
    rule: 'notAHabit',
  });
});

it('a month has one review, written bit by bit', async () => {
  expect(await getMonthReview('u1', '2026-12')).toBeNull();
  await updateMonthReview('u1', '2026-12', {wentWell: 'the bus'});
  await updateMonthReview('u1', '2026-12', {toChange: 'fewer taxis', finishedAt: 5});
  expect(await getMonthReview('u1', '2026-12')).toMatchObject({
    wentWell: 'the bus',
    toChange: 'fewer taxis',
    finishedAt: 5,
  });
  expect(await database.get('month_reviews').query().fetchCount()).toBe(1);
});
