/** The time now, for whatever counts on a screen (Spent, stage 1): it ticks only while it is looked at. */
import {act, renderHook} from '@testing-library/react-native';
import {useNow} from '../../../../src/ui/hooks/useNow';

let mockFocused = true;
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => {
    const {useEffect} = require('react');
    const focused = mockFocused;
    useEffect(() => (focused ? effect() : undefined), [effect, focused]);
  },
}));

const START = new Date(2026, 10, 6, 12).getTime();
beforeEach(() => {
  mockFocused = true;
  jest.useFakeTimers({now: START});
});
afterEach(() => jest.useRealTimers());

const pass = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

it('tells the time again at every step, and stands still with no step', async () => {
  const {result, rerender} = await renderHook((props: {every: number | null}) => useNow(props.every), {
    initialProps: {every: 1000},
  });
  expect(result.current).toBe(START);
  await pass(3500);
  expect(result.current).toBe(START + 3000);
  // Nothing counts any more: the time is told once, then left.
  await rerender({every: null});
  expect(result.current).toBe(START + 3500);
  await pass(60_000);
  expect(result.current).toBe(START + 3500);
});

it('stops behind another screen, and is right at once on the way back', async () => {
  const {result, rerender} = await renderHook(() => useNow(1000));
  mockFocused = false;
  await rerender(undefined);
  await pass(60_000);
  expect(result.current).toBe(START);
  mockFocused = true;
  await rerender(undefined);
  expect(result.current).toBe(START + 60_000);
});
