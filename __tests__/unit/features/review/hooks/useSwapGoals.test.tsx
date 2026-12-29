/** The goals a swap leads to: less of the one, more of the other, each set once. */
import {act} from '@testing-library/react-native';
import {useMonthGoals} from '../../../../../src/features/review/hooks/useMonthGoals';
import {useSwapGoals} from '../../../../../src/features/review/hooks/useSwapGoals';
import {createMonthGoal, getMonthGoals} from '../../../../../src/data/services/goalService';
import type {PaidThing} from '../../../../../src/domain/swap';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

let seed: AccountsSeed;
const thing = (name: string, over: Partial<PaidThing> = {}): PaidThing => ({
  name,
  categoryId: seed.snacks,
  times: 12,
  spent: 300,
  each: 25,
  ms: null,
  ...over,
});
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

beforeEach(async () => {
  jest.useFakeTimers({now: new Date('2026-12-02T09:00:00').getTime(), advanceTimers: true});
  seed = await seedAccounts();
});
afterEach(() => jest.useRealTimers());

const open = async () => {
  const {result} = await renderHookInApp(() => useSwapGoals('2026-12', useMonthGoals('2026-12') ?? []));
  await settle();
  return result;
};

it('is at most what is left of the one, and is set once however often it is tapped', async () => {
  const asGoals = await open();
  const less = asGoals.current.less(thing('Taxi'), 5);
  expect(less).toMatchObject({isSet: false, goal: {direction: 'atMost', title: 'Taxi', target: 7}});
  await act(async () => {
    less.set();
    less.set();
  });
  await settle();
  expect(await getMonthGoals(seed.userId, '2026-12')).toMatchObject([{kind: 'count', target: 7, baseline: 12}]);
  expect(asGoals.current.less(thing('Taxi'), 2)).toMatchObject({isSet: true, goal: {target: 7}});
  // One that is part of it is in that goal already.
  expect(asGoals.current.less(thing('Taxi to the market'), 2)).toMatchObject({isSet: true, goal: {title: 'Taxi'}});
});

it('is at least what there was and the swapped ones of the other, unless that is free', async () => {
  const asGoals = await open();
  expect(asGoals.current.more(thing('Bus', {times: 4, each: 2}), 5)).toMatchObject({
    isSet: false,
    goal: {direction: 'atLeast', title: 'Bus', target: 9},
  });
  expect(asGoals.current.more(thing('Walking', {times: 0, each: 0}), 5)).toBeNull();
});

it('an amount set for the same thing is the goal there is', async () => {
  await createMonthGoal(seed.userId, '2026-12', {
    kind: 'money',
    direction: 'atMost',
    title: 'Taxi',
    categoryId: null,
    habitId: null,
    target: 200,
    baseline: 300,
  });
  expect((await open()).current.less(thing('Taxi'), 5)).toMatchObject({
    isSet: true,
    goal: {kind: 'money', target: 200},
  });
});
