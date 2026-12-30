import {useCallback, useContext, useEffect, useLayoutEffect, useRef} from 'react';
import {NavigationContext} from '@react-navigation/native';
import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

/** What a page scrolls with: a ScrollView, or a list. */
interface Scrolls {
  scrollTo?: (to: {y: number; animated: boolean}) => void;
  scrollToOffset?: (to: {offset: number; animated: boolean}) => void;
}

type OnScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

/** Closer to its top than this, a page is at its top. */
const TOP = 24;

/**
 * The tab that is open, pressed again: up to the top of its page, and from there back to now. Give
 * `scroller` and `onScroll` to the page's list; `follow` is the page's own `onScroll`, called as well.
 * `page` names what is scrolled where a new list takes its place: that one begins at its top.
 */
export const useTabAgain = <T extends Scrolls>(goNow?: () => void, follow?: OnScroll, page?: string) => {
  const scroller = useRef<T>(null);
  const y = useRef(0);
  const now = useRef(goNow);
  now.current = goNow;
  const navigation = useContext(NavigationContext);
  useLayoutEffect(() => {
    y.current = 0;
  }, [page]);

  useEffect(
    () =>
      navigation?.addListener('tabPress' as never, () => {
        if (!navigation.isFocused()) {
          return;
        }
        if (y.current <= TOP) {
          now.current?.();
          return;
        }
        scroller.current?.scrollTo?.({y: 0, animated: true});
        scroller.current?.scrollToOffset?.({offset: 0, animated: true});
      }),
    [navigation],
  );

  const onScroll = useCallback<OnScroll>(
    event => {
      y.current = event.nativeEvent.contentOffset.y;
      follow?.(event);
    },
    [follow],
  );
  return {scroller, onScroll};
};
