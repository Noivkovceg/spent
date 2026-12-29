/**
 * The monthly review (Spent, stage 4) on two invented months: what stood out and the way to a goal,
 * the user's own words that save themselves, finishing, and looking at earlier ones. Real LokiJS
 * database and the app's own English, on the morning of Wed 2 December 2026.
 */
import React from 'react';
import {act, fireEvent, screen, within} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {MonthReviewScreen} from '../../../../../src/features/review/screens/MonthReviewScreen';
import {
  createMonthGoal,
  getMonthGoals,
  getMonthReview,
  updateMonthReview,
  type MonthGoalFields,
} from '../../../../../src/data/services/goalService';
import * as goalService from '../../../../../src/data/services/goalService';
import {navigate} from '../../../../../src/platform/navigationUtils';
import {rerunProducers} from '../../../../../src/pro/producers';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {seedReviewMonths, type ReviewSeed} from '../../../../harness/reviewSeed';
import {renderInApp} from '../../../../harness/render';

let mockParams: {month?: string} | undefined;
jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/pro/producers', () => ({rerunProducers: jest.fn(async () => undefined)}));
jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
}));

// The first render loads every module the screen draws with, which alone can take seconds on a busy machine.
jest.setTimeout(60_000);

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
/** Lets the reads finish, and whatever is written after a pause in typing. */
const settle = (ms = 300) => act(() => jest.advanceTimersByTimeAsync(ms));

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-12-02', '09:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  resetDialogs();
  jest.mocked(navigate).mockClear();
  jest.mocked(rerunProducers).mockClear();
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  jest.useRealTimers();
});

const show = async (month?: string) => {
  mockParams = month === undefined ? undefined : {month};
  const view = await renderInApp(<MonthReviewScreen />);
  await settle();
  return view;
};
const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', {name}));
  await settle();
};
const goal = (over: Partial<MonthGoalFields>): MonthGoalFields => ({
  kind: 'count',
  direction: 'atMost',
  title: 'Taxi',
  categoryId: null,
  habitId: null,
  target: 8,
  baseline: 14,
  ...over,
});
/** The card that tells about one thing. */
const card = (heading: string) => {
  const cards = screen.getAllByTestId(/^finding-/);
  const found = cards.find(one => within(one).queryByText(heading) !== null);
  if (!found) {
    throw new Error(`No finding "${heading}"`);
  }
  return within(found);
};

describe('a month with records', () => {
  let months: ReviewSeed;
  beforeEach(async () => {
    months = await seedReviewMonths(seed);
  });

  it('opens with the month that has just ended, tells what stood out, and the rest on a tap', async () => {
    await show();
    expect(within(screen.getByTestId('review-figures')).getByText('₹338')).toBeOnTheScreen();
    expect(screen.getByText('₹16 more than the month before')).toBeOnTheScreen();
    expect(screen.getByText('The plain facts of November, next to the month before.')).toBeOnTheScreen();
    const taxi = card('Taxi cost ₹56 more');
    expect(taxi.getByText('14 times, ₹98 in all. The month before it was 6 times, ₹42.')).toBeOnTheScreen();
    expect(taxi.getByText('All of them were during Work.')).toBeOnTheScreen();
    expect(screen.getByText('Study took 9 h 20 min more')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^finding-/)).toHaveLength(4);
    await press('Show 1 more');
    expect(screen.getAllByTestId(/^finding-/)).toHaveLength(5);
    expect(screen.queryByTestId('more-findings')).toBeNull();
  });

  it('a swap is offered while the next month can still be planned, and its goal is among the others', async () => {
    const view = await show();
    expect(screen.getByRole('button', {name: 'Instead of, Taxi'})).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('What instead?'), 'Bus');
    await fireEvent.changeText(screen.getByLabelText('What does one cost?'), '2');
    await press('Taxi: at most 7 times');
    expect(await getMonthGoals(seed.userId, '2026-12')).toMatchObject([{title: 'Taxi', target: 7, baseline: 14}]);
    expect(screen.queryByText('No goals yet. Take one from what stood out, or add your own.')).toBeNull();
    expect(card('Taxi cost ₹56 more').getByText('There is a goal for this')).toBeOnTheScreen();
    await view.unmount();
    await show('2026-10');
    expect(screen.queryByTestId('swap')).toBeNull();
  });

  it('a finding becomes a goal for the month after, filled in, and shows the records behind it', async () => {
    await show();
    const taxi = card('Taxi cost ₹56 more');
    await fireEvent.press(taxi.getByRole('button', {name: 'Make it a goal'}));
    expect(navigate).toHaveBeenLastCalledWith('MonthGoalScreen', {
      month: '2026-12',
      kind: 'count',
      title: 'Taxi',
      categoryId: months.transport,
      habitId: undefined,
      baseline: 14,
    });
    await fireEvent.press(taxi.getByRole('button', {name: 'Look closer'}));
    expect(navigate).toHaveBeenLastCalledWith('CategoryTransactionScreen', {
      categoryId: months.transport,
      yearMonth: '2026-11',
    });
    await fireEvent.press(card('Study took 9 h 20 min more').getByRole('button', {name: 'Look closer'}));
    expect(navigate).toHaveBeenLastCalledWith('TimeDetailScreen', {
      of: 'activity',
      key: 'study',
      title: 'Study',
      length: 'month',
      back: 1,
    });
    await fireEvent.press(card('Stretch was kept least').getByRole('button', {name: 'Look closer'}));
    expect(navigate).toHaveBeenLastCalledWith('HabitScreen', {habitId: months.stretch});
  });

  it('a thing that has a goal says so instead of offering another', async () => {
    await createMonthGoal(seed.userId, '2026-12', goal({}));
    await show();
    const taxi = card('Taxi cost ₹56 more');
    expect(taxi.getByText('There is a goal for this')).toBeOnTheScreen();
    expect(taxi.queryByRole('button', {name: 'Make it a goal'})).toBeNull();
    // Listed among the goals of December, where it can be opened and changed.
    await fireEvent.press(screen.getByRole('button', {name: /^Taxi: at most 8 times, 0 of 8/}));
    const [saved] = await getMonthGoals(seed.userId, '2026-12');
    expect(navigate).toHaveBeenLastCalledWith('MonthGoalScreen', {month: '2026-12', goalId: saved?.id});
  });

  it('the goals of the month itself show how they turned out', async () => {
    await createMonthGoal(seed.userId, '2026-11', goal({}));
    await createMonthGoal(
      seed.userId,
      '2026-11',
      goal({kind: 'time', direction: 'atLeast', title: 'Study', target: 1200}),
    );
    await createMonthGoal(
      seed.userId,
      '2026-11',
      goal({kind: 'habit', direction: 'atLeast', title: 'Read', habitId: months.read, target: 80}),
    );
    await show();
    expect(screen.getByRole('header', {name: 'Goals for November'})).toBeOnTheScreen();
    expect(screen.getByLabelText('Taxi: at most 8 times, 14 of 8, Not kept')).toBeOnTheScreen();
    expect(screen.getByLabelText('Study: at least 20 h, 23 h 20 min of 20 h, Kept')).toBeOnTheScreen();
    expect(screen.getByLabelText('Read: at least 80%, 90%, Kept')).toBeOnTheScreen();
  });

  it('a month whose next one is over too can be read, and offers no goal', async () => {
    await show('2026-10');
    expect(screen.getByText('The plain facts of October.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', {name: 'Make it a goal'})).toBeNull();
    expect(screen.queryByRole('header', {name: 'Goals for November'})).toBeNull();
    await press('Next month');
    expect(screen.getByRole('header', {name: 'Goals for December'})).toBeOnTheScreen();
  });
});

describe('the user’s own part', () => {
  const wentWell = () => screen.getByPlaceholderText('A calm week, a habit that held');
  const toChange = () => screen.getByPlaceholderText('The bus instead of a taxi in the morning');

  it('with too little recorded the words and the goals still work', async () => {
    await show();
    expect(
      screen.getByText(
        'Too little was recorded in November to say what stood out. Your own words and goals work all the same.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId('review-figures')).toBeNull();
    await press('Add a goal, No goals yet. Take one from what stood out, or add your own.');
    expect(navigate).toHaveBeenLastCalledWith('MonthGoalScreen', {month: '2026-12'});
  });

  it('words are kept shortly after typing stops, and at once when the page is left', async () => {
    const view = await show();
    await fireEvent.changeText(wentWell(), 'Quiet evenings');
    await settle(1000);
    expect(await getMonthReview(seed.userId, '2026-11')).toMatchObject({wentWell: 'Quiet evenings', finishedAt: null});
    await fireEvent.changeText(toChange(), 'Take the bus');
    await view.unmount();
    await settle();
    expect(await getMonthReview(seed.userId, '2026-11')).toMatchObject({
      wentWell: 'Quiet evenings',
      toChange: 'Take the bus',
    });
  });

  it('words of one month do not follow into another', async () => {
    await updateMonthReview(seed.userId, '2026-10', {wentWell: 'October words'});
    await show();
    await fireEvent.changeText(wentWell(), 'November words');
    await press('Previous month');
    expect(wentWell()).toHaveProp('value', 'October words');
    await press('Next month');
    expect(wentWell()).toHaveProp('value', 'November words');
  });

  it('a save that fails is said, and tried again with what was typed since', async () => {
    await show();
    jest.spyOn(goalService, 'updateMonthReview').mockRejectedValueOnce(new Error('disk full'));
    await fireEvent.changeText(wentWell(), 'Quiet evenings');
    await settle(1000);
    expect(dialogsSaid()).toHaveLength(1);
    await fireEvent.changeText(toChange(), 'Take the bus');
    await settle(1000);
    expect(await getMonthReview(seed.userId, '2026-11')).toMatchObject({
      wentWell: 'Quiet evenings',
      toChange: 'Take the bus',
    });
  });

  it('finished, it opens with the goals of the month after, and is not reminded of', async () => {
    await createMonthGoal(seed.userId, '2026-12', goal({kind: 'words', title: 'Cook at home', target: 0, baseline: 0}));
    await show();
    await fireEvent.changeText(wentWell(), 'Quiet evenings');
    await press('Finish the review');
    expect(await getMonthReview(seed.userId, '2026-11')).toMatchObject({
      wentWell: 'Quiet evenings',
      finishedAt: expect.any(Number),
    });
    expect(rerunProducers).toHaveBeenCalled();
    const done = within(screen.getByTestId('review-finished'));
    expect(done.getByText('November is reviewed')).toBeOnTheScreen();
    expect(done.getByText('Finished on Dec 2. The Today page shows how these goals are going.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', {name: 'Finish the review'})).toBeNull();
    // Own words are ticked off by hand, and back: by the round tick, or as an action of the row.
    await fireEvent.press(screen.getByLabelText('Mark “Cook at home” as done'));
    await settle();
    expect((await getMonthGoals(seed.userId, '2026-12'))[0]?.doneAt).not.toBeNull();
    const row = screen.getByLabelText(/^Cook at home, /);
    expect(row).toHaveProp('accessibilityActions', [{name: 'tick', label: 'Mark “Cook at home” as not done'}]);
    await fireEvent(row, 'accessibilityAction', {nativeEvent: {actionName: 'tick'}});
    await settle();
    expect((await getMonthGoals(seed.userId, '2026-12'))[0]?.doneAt).toBeNull();
  });

  it('a finish that could not be saved stays open', async () => {
    await show();
    jest.spyOn(goalService, 'updateMonthReview').mockRejectedValueOnce(new Error('disk full'));
    await press('Finish the review');
    expect(dialogsSaid()).toHaveLength(1);
    expect(screen.getByRole('button', {name: 'Finish the review'})).toBeOnTheScreen();
    expect(screen.queryByTestId('review-finished')).toBeNull();
  });

  it('finished without goals it says one can still be added; earlier reviews open from the list', async () => {
    await updateMonthReview(seed.userId, '2026-11', {finishedAt: at('2026-12-01', '20:00')});
    await updateMonthReview(seed.userId, '2026-09', {wentWell: 'Long walks', finishedAt: at('2026-10-01', '20:00')});
    await show();
    expect(screen.getByText('Finished on Dec 1. You can still add a goal.')).toBeOnTheScreen();
    await press('Open the review of September 2026');
    expect(screen.getByText('September is reviewed')).toBeOnTheScreen();
    expect(wentWell()).toHaveProp('value', 'Long walks');
  });
});
