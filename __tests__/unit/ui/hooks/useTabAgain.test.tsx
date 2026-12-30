/** The open tab pressed again: up to the top of its page first, and from there back to now. */
import React, {type ReactNode} from 'react';
import {NavigationContext} from '@react-navigation/native';
import {act, renderHook} from '@testing-library/react-native';
import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';
import {useTabAgain} from '../../../../src/ui/hooks/useTabAgain';

let press: () => void = () => undefined;
let focused = true;
const off = jest.fn();
const navigation = {
  isFocused: () => focused,
  addListener: (_name: string, listener: () => void) => {
    press = listener;
    return off;
  },
};
const InTab = ({children}: {children: ReactNode}) => (
  <NavigationContext.Provider value={navigation as never}>{children}</NavigationContext.Provider>
); // only what the hook asks of it
const at = (y: number) => ({nativeEvent: {contentOffset: {x: 0, y}}}) as NativeSyntheticEvent<NativeScrollEvent>;

const goNow = jest.fn();
const scrollTo = jest.fn();
const follow = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  focused = true;
});
const show = async () => {
  const shown = await renderHook(
    ({page}: {page: string}) => {
      const again = useTabAgain<{scrollTo: typeof scrollTo}>(goNow, follow, page);
      again.scroller.current = {scrollTo};
      return again;
    },
    {wrapper: InTab, initialProps: {page: 'day'}},
  );
  return shown;
};

it('scrolls up from further down, and goes back to now from the top', async () => {
  const {result} = await show();
  await act(async () => result.current.onScroll(at(600)));
  expect(follow).toHaveBeenCalledWith(at(600));
  press();
  expect(scrollTo).toHaveBeenCalledWith({y: 0, animated: true});
  expect(goNow).not.toHaveBeenCalled();
  await act(async () => result.current.onScroll(at(0)));
  press();
  expect(goNow).toHaveBeenCalledTimes(1);
  expect(scrollTo).toHaveBeenCalledTimes(1);
});

it('a list is scrolled by its own name for it', async () => {
  const scrollToOffset = jest.fn();
  const {result} = await renderHook(() => useTabAgain<{scrollToOffset: typeof scrollToOffset}>(), {wrapper: InTab});
  result.current.scroller.current = {scrollToOffset};
  await act(async () => result.current.onScroll(at(600)));
  press();
  expect(scrollToOffset).toHaveBeenCalledWith({offset: 0, animated: true});
  await act(async () => result.current.onScroll(at(0)));
  press(); // nowhere further to go
  expect(scrollToOffset).toHaveBeenCalledTimes(1);
});

it('a press that opens the tab does nothing more, and a new page begins at its top', async () => {
  const {result, rerender, unmount} = await show();
  await act(async () => result.current.onScroll(at(600)));
  focused = false;
  press();
  expect(scrollTo).not.toHaveBeenCalled();
  focused = true;
  await rerender({page: 'week'});
  press();
  expect(goNow).toHaveBeenCalledTimes(1);
  await unmount();
  expect(off).toHaveBeenCalled();
});

it('does nothing outside a navigator', async () => {
  const {result} = await renderHook(() => useTabAgain(goNow));
  expect(() => result.current.onScroll(at(5))).not.toThrow();
});
