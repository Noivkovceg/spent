/** The swap in the monthly review: what it begins with, and what starts over when a side is changed. */
import {act, renderHook} from '@testing-library/react-native';
import {useSwap} from '../../../../../src/features/review/hooks/useSwap';
import type {SwapRows} from '../../../../../src/domain/swap';
import {periodFor} from '../../../../../src/domain/period';

const pay = (title: string, amount: number, times: number, categoryId: string): SwapRows['payments'] =>
  Array.from({length: times}, (_, i) => ({
    title,
    amount,
    categoryId,
    date: `2026-11-${String(i + 1).padStart(2, '0')}`,
    recurring: false,
  }));
const rowsOf = (...payments: SwapRows['payments'][]): SwapRows => ({
  payments: payments.flat(),
  refunds: [],
  entries: [],
  month: periodFor('2026-11'),
  before: periodFor('2026-10'),
  grown: [],
});
const MONTH = rowsOf(
  pay('Taxi', 25, 13, 'ride'),
  pay('Bus', 2, 4, 'ride'),
  pay('Tram', 3, 1, 'ride'),
  pay('Lunch', 30, 8, 'food'),
);
const open = async (rows: SwapRows) => {
  const {result} = await renderHook(() => useSwap(rows));
  return result;
};

it('begins with the taxi, the bus, and half of the times', async () => {
  const swap = await open(MONTH);
  expect(swap.current).toMatchObject({from: {name: 'Taxi'}, to: {name: 'Bus'}, times: 7, isOwn: false, isSame: false});
  expect(swap.current?.outcome).toEqual({kept: 161, longer: null});
  expect(swap.current?.froms.map(({name}) => name)).toEqual(['Taxi', 'Lunch', 'Bus']);
  expect(swap.current?.tos.map(({name}) => name)).toEqual(['Bus', 'Tram']);
});

it('the other side is one of those offered, or one the user names and prices', async () => {
  const swap = await open(MONTH);
  await act(async () => swap.current?.chooseTo('Tram'));
  expect(swap.current).toMatchObject({to: {name: 'Tram'}, isOwn: false, outcome: {kept: 154}});
  await act(async () => swap.current?.nameOwn(''));
  expect(swap.current).toMatchObject({to: null, isOwn: true, isCostAsked: false, outcome: null});
  await act(async () => swap.current?.nameOwn(' Bicycle '));
  expect(swap.current).toMatchObject({to: {name: 'Bicycle', each: null}, isCostAsked: true, outcome: null});
  await act(async () => swap.current?.setCost('0'));
  expect(swap.current?.outcome).toEqual({kept: 175, longer: null});
  // Back to one of those offered.
  await act(async () => swap.current?.chooseTo('Bus'));
  expect(swap.current).toMatchObject({to: {name: 'Bus'}, isOwn: false});
});

it('another thing to do less of starts the rest over', async () => {
  const swap = await open(MONTH);
  await act(async () => swap.current?.setTimes(12));
  await act(async () => swap.current?.nameOwn('Bicycle'));
  await act(async () => swap.current?.setCost('1'));
  await act(async () => swap.current?.chooseFrom('Lunch'));
  // Nothing cheaper in its category: the name is asked for.
  expect(swap.current).toMatchObject({from: {name: 'Lunch'}, to: null, times: 4, isOwn: true, typed: '', cost: ''});
  await act(async () => swap.current?.chooseFrom('Taxi'));
  expect(swap.current).toMatchObject({to: {name: 'Bus'}, times: 7});
});

it('is nothing where nothing was bought often', async () => {
  expect((await open(rowsOf(pay('Taxi', 25, 3, 'ride')))).current).toBeNull();
});
