/**
 * "Instead of the taxi, the bus" in the monthly review: the pair it begins with, choosing another, a price
 * typed for what was never paid for, and the goals it leads to. Real LokiJS database, the app's own English.
 */
import React from 'react';
import {act, fireEvent, screen, within} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {SwapCard} from '../../../../../src/features/review/components/SwapCard';
import {useMonthFacts} from '../../../../../src/features/review/hooks/useMonthFacts';
import {useMonthGoals} from '../../../../../src/features/review/hooks/useMonthGoals';
import * as goalService from '../../../../../src/data/services/goalService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {fetchCategories} from '../../../../../src/store/slices/categoryDataSlice';
import {store} from '../../../../../src/store/store';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';
import * as services from '../../../../harness/services';

jest.mock('../../../../../src/ui/context/DialogContext', () =>
  require('../../../../harness/mocks/dialogs').dialogContextMock(),
);
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

jest.setTimeout(60_000);
const at = (day: number, clock: string): number =>
  new Date(`2026-11-${String(day).padStart(2, '0')}T${clock}:00`).getTime();
const settle = () => act(() => jest.advanceTimersByTimeAsync(300));

let seed: AccountsSeed;
let transport: string;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date('2026-12-02T09:00:00').getTime(), advanceTimers: true});
  resetDialogs();
  seed = await seedAccounts();
  transport = await services.createCategory('Transport', seed.userId, 'car', '#2266aa', 'expense');
  await store.dispatch(fetchCategories());
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

/** `times` payments, on the first days of November, each timed when `minutes` is given. */
const pay = async (title: string, amount: number, times: number, categoryId: string, minutes?: number) => {
  for (let day = 1; day <= times; day++) {
    const start = at(day, '08:30');
    const timeEntryId = minutes
      ? await createTimeEntry(seed.userId, {title, categoryId, startAt: start, endAt: start + minutes * 60_000})
      : null;
    const date = `2026-11-${String(day).padStart(2, '0')}T08:30:00`;
    await services.createExpense(seed.userId, title, amount, '', categoryId, date, {timeEntryId});
  }
};

const Card = () => {
  const facts = useMonthFacts('2026-11');
  const goals = useMonthGoals('2026-12');
  return facts && goals ? <SwapCard rows={facts.paid} month="2026-12" goals={goals} /> : null;
};
const show = async () => {
  await renderInApp(<Card />);
  await settle();
};
const press = async (name: string | RegExp) => {
  await fireEvent.press(screen.getByRole('button', {name}));
  await settle();
};
const choose = async (name: string) => {
  await fireEvent.press(screen.getByRole('radio', {name}));
  await settle();
};
const type = async (label: string, text: string) => {
  await fireEvent.changeText(screen.getByLabelText(label), text);
  await settle();
};
const outcome = () => within(screen.getByTestId('swap-outcome'));
const goalsSaved = () => goalService.getMonthGoals(seed.userId, '2026-12');

it('begins with the taxi and the bus, and says what half of them would keep and take', async () => {
  await pay('Taxi to the market', 25, 7, transport, 20);
  await pay('Taxi to the office', 25, 5, transport, 20);
  await pay('Bus', 2, 4, transport, 36);
  await show();
  expect(screen.getByRole('button', {name: 'Instead of, Taxi'})).toBeOnTheScreen();
  expect(screen.getByRole('button', {name: 'Take, Bus'})).toBeOnTheScreen();
  expect(screen.getByRole('adjustable')).toHaveAccessibilityValue({text: '6 of 12 times'});
  expect(outcome().getByText('You would keep about ₹138 a month.')).toBeOnTheScreen();
  expect(outcome().getByText('Taxi costs ₹25 on average, Bus ₹2.')).toBeOnTheScreen();
  expect(outcome().getByText('Bus takes about 15 min longer each time, 1 h 30 min in all.')).toBeOnTheScreen();

  await press('One time more');
  expect(outcome().getByText('You would keep about ₹161 a month.')).toBeOnTheScreen();
});

it('one tap makes it a goal for the next month, and another for the other side', async () => {
  await pay('Taxi', 25, 12, transport);
  await pay('Bus', 2, 4, transport);
  await show();
  expect(screen.getByText('As a goal for December')).toBeOnTheScreen();
  const button = screen.getByRole('button', {name: 'Taxi: at most 6 times'});
  // Twice in a row is still one goal.
  await fireEvent.press(button);
  await fireEvent.press(button);
  await settle();
  expect(await goalsSaved()).toMatchObject([
    {kind: 'count', direction: 'atMost', title: 'Taxi', categoryId: transport, target: 6, baseline: 12},
  ]);
  // It is said as set, and stays what it is when the swap is changed.
  await press('One time fewer');
  expect(screen.queryByRole('button', {name: /^Taxi: at most/})).toBeNull();
  expect(screen.getByText('Taxi: at most 6 times')).toBeOnTheScreen();
  await press('Bus: at least 9 times');
  expect(await goalsSaved()).toMatchObject([
    {title: 'Taxi'},
    {direction: 'atLeast', title: 'Bus', target: 9, baseline: 4},
  ]);
});

it('a goal that could not be saved is said, and can be tried again', async () => {
  await pay('Taxi', 25, 4, transport);
  await pay('Bus', 2, 4, transport);
  await show();
  jest.spyOn(goalService, 'createMonthGoal').mockRejectedValueOnce(new Error('disk full'));
  await press('Taxi: at most 2 times');
  expect(dialogsSaid()).toEqual([expect.stringContaining("This couldn't be saved.")]);
  await press('Taxi: at most 2 times');
  expect(await goalsSaved()).toHaveLength(1);
});

it('another thing can be chosen on both sides; its own side starts over', async () => {
  await pay('Taxi', 25, 12, transport);
  await pay('Bus', 2, 4, transport);
  await pay('Lunch', 30, 10, seed.snacks);
  await pay('Soup', 10, 2, seed.snacks);
  await show();
  await press('One time more');
  await press('Instead of, Taxi');
  await choose('Lunch');
  expect(screen.queryByRole('radio')).toBeNull();
  expect(screen.getByRole('button', {name: 'Take, Soup'})).toBeOnTheScreen();
  expect(screen.getByRole('adjustable')).toHaveAccessibilityValue({text: '5 of 10 times'});
  expect(outcome().getByText('You would keep about ₹100 a month.')).toBeOnTheScreen();
});

describe('something else', () => {
  beforeEach(async () => {
    await pay('Taxi', 25, 12, transport);
  });

  it('with nothing to suggest its name is asked for, then what one costs', async () => {
    await show();
    expect(screen.getByRole('button', {name: 'Take, Something else'})).toBeOnTheScreen();
    expect(screen.queryByTestId('swap-outcome')).toBeNull();
    expect(screen.queryByLabelText('What does one cost?')).toBeNull();
    await type('What instead?', 'Minibus');
    expect(screen.queryByTestId('swap-outcome')).toBeNull();
    await type('What does one cost?', '5');
    expect(outcome().getByText('You would keep about ₹120 a month.')).toBeOnTheScreen();
    expect(outcome().queryByText(/longer|less each time/)).toBeNull();
    await press('Minibus: at least 6 times');
    expect(await goalsSaved()).toMatchObject([{title: 'Minibus', categoryId: null, target: 6, baseline: 0}]);
  });

  it('something free is no goal of its own: nothing would ever count for it', async () => {
    await show();
    await type('What instead?', 'Walking');
    await type('What does one cost?', '0');
    expect(outcome().getByText('You would keep about ₹150 a month.')).toBeOnTheScreen();
    expect(screen.getByTestId('swap-less')).toBeOnTheScreen();
    expect(screen.queryByTestId('swap-more')).toBeNull();
  });

  it('something paid for, wherever it was put, has its price', async () => {
    await pay('Tram', 3, 2, seed.snacks);
    await show();
    await type('What instead?', 'tram');
    expect(screen.queryByLabelText('What does one cost?')).toBeNull();
    expect(outcome().getByText('Taxi costs ₹25 on average, tram ₹3.')).toBeOnTheScreen();
  });

  it('a part of the same thing is no other thing', async () => {
    await show();
    await type('What instead?', 'Taxi to the market');
    expect(screen.getByText('Taxi and Taxi to the market are counted as one thing. Choose another.')).toBeOnTheScreen();
    expect(screen.queryByTestId('swap-less')).toBeNull();
  });
});

it('is not there when nothing was bought often', async () => {
  await pay('Taxi', 25, 3, transport);
  await show();
  expect(screen.queryByTestId('swap')).toBeNull();
});
