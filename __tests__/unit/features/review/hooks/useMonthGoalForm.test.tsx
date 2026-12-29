/** The form behind a month's goal (Spent, stage 4): what starts over when its subject changes, and what is saved. */
import {act} from '@testing-library/react-native';
import {useMonthGoalForm, type GoalOpening} from '../../../../../src/features/review/hooks/useMonthGoalForm';
import {createMonthGoal, getMonthGoals} from '../../../../../src/data/services/goalService';
import {deleteHabit, setHabitArchived} from '../../../../../src/data/services/habitService';
import type {MonthGoalData} from '../../../../../src/domain/goals';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {seedReviewMonths, type ReviewSeed} from '../../../../harness/reviewSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

jest.setTimeout(60_000);
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
/** Lets the reads and writes that wait finish. */
const settle = (ms = 100) => act(() => jest.advanceTimersByTimeAsync(ms));

let seed: AccountsSeed;
let months: ReviewSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-12-02', '09:00'), advanceTimers: true});
  seed = await seedAccounts();
  months = await seedReviewMonths(seed);
});
afterEach(() => jest.useRealTimers());

const open = async (goal: MonthGoalData | null, opening: GoalOpening = {}) => {
  const {result} = await renderHookInApp(() => useMonthGoalForm('2026-12', goal, opening));
  await settle();
  return result;
};

it('a target set by hand does not follow to another thing, whose own starting figure is another', async () => {
  const form = await open(null, {kind: 'count', title: 'Taxi', baseline: 14});
  await act(async () => form.current.step(-1));
  expect(form.current).toMatchObject({target: 7, touched: {target: 7}});
  await act(async () => form.current.changeTitle('Groceries'));
  expect(form.current).toMatchObject({target: 3, touched: {target: null}, last: {times: 6, spent: 240}});
  // The other way round it starts from more, not from less.
  await act(async () => form.current.chooseDirection('atLeast'));
  expect(form.current).toMatchObject({target: 8, saves: null});
});

it('the suggestions fit the measure', async () => {
  const form = await open(null);
  expect(form.current.suggestions).toEqual(['Groceries', 'Taxi']);
  await act(async () => form.current.chooseKind('count'));
  expect(form.current.suggestions).toEqual(['Taxi', 'Groceries']);
  await act(async () => form.current.chooseKind('time'));
  expect(form.current.suggestions).toEqual(['Study']);
  await act(async () => form.current.chooseKind('words'));
  expect(form.current.suggestions).toEqual([]);
  await act(async () => form.current.step(1));
  expect(form.current.touched.target).toBeNull();
});

it('a title brings the category it was last put in, so the goal has its colour', async () => {
  const form = await open(null);
  await act(async () => form.current.changeTitle(' taxi '));
  await act(async () => form.current.save());
  expect(await getMonthGoals(seed.userId, '2026-12')).toMatchObject([{title: 'taxi', categoryId: months.transport}]);
});

it('a title says what it counts; an app of the same name counts none of it', async () => {
  const form = await open(null, {kind: 'count', title: 'taxi'});
  expect(form.current.last).toMatchObject({times: 14, titles: ['Taxi']});
  const app = await open(null, {kind: 'screen', title: 'Taxi'});
  expect(app.current.last).toMatchObject({times: 0, spent: 0, titles: []});
});

it('nothing is saved while it is about nothing', async () => {
  const form = await open(null);
  expect(form.current).toMatchObject({isComplete: false, last: null, named: false});
  await act(async () => form.current.save());
  await act(async () => form.current.remove());
  expect(await getMonthGoals(seed.userId, '2026-12')).toEqual([]);
});

it('a habit given up is offered no more, but stays in the goal that is about it', async () => {
  const goalId = await createMonthGoal(seed.userId, '2026-12', {
    kind: 'habit',
    direction: 'atLeast',
    title: 'Read',
    categoryId: null,
    habitId: months.read,
    target: 80,
    baseline: 60,
  });
  await setHabitArchived(months.read, true);
  expect((await open(null, {kind: 'habit'})).current.habits.map(habit => habit.title)).toEqual(['Stretch']);
  const [goal] = await getMonthGoals(seed.userId, '2026-12');
  const form = await open(goal ?? null);
  expect(form.current.habits.map(habit => habit.title)).toEqual(['Read', 'Stretch']);
  await act(async () => form.current.step(1));
  await act(async () => form.current.save());
  expect(await getMonthGoals(seed.userId, '2026-12')).toMatchObject([{id: goalId, title: 'Read', target: 90}]);
  // Deleted, the goal goes on as the user's own words.
  await deleteHabit(months.read);
  const [left] = await getMonthGoals(seed.userId, '2026-12');
  expect((await open(left ?? null)).current).toMatchObject({kind: 'words', words: 'Read', isComplete: true});
});
