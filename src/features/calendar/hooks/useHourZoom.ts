import {useCallback, useMemo, useRef, useState} from 'react';
import type {ScrollViewProps} from 'react-native';
import {Gesture} from 'react-native-gesture-handler';
import {useSharedValue} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';
import {hourUnder, scrollFor, zoomed, type ZoomRange} from '../../../domain/hourZoom';
import type {MmkvPreference} from '../../../platform/mmkvPreference';

/** A change of the spread, or of the place between the fingers, too small to draw the page for. */
const LEAST_SPREAD = 0.01;
const LEAST_MOVE = 2;
/** Two fingers do not move this far between two events: one was lifted, and the middle is now under the other. */
const LIFTED = 40;

type OnScroll = NonNullable<ScrollViewProps['onScroll']>;

interface HourZoomOptions {
  preference: MmkvPreference<number>;
  range: ZoomRange;
  /** An hour's height when nothing is zoomed. */
  usual: number;
  /** What stands on the page above the first hour. */
  above: number;
  onScroll: ScrollViewProps['onScroll'];
}

/**
 * Two fingers spread the hours apart or bring them together, as on any calendar, and the hour between them
 * stays where it is. The words keep their size: the page is laid out anew, not blown up. It stays so until
 * it is pinched again.
 */
export const useHourZoom = ({preference, range, usual, above, onScroll}: HourZoomOptions) => {
  const [zoom, setZoom] = useState(preference.get);
  /** Where the page was put with its last zoom; null until it is pinched. */
  const [offset, setOffset] = useState<{x: number; y: number} | null>(null);
  const [pinching, setPinching] = useState(false);
  const scrolled = useRef(0);
  const begun = useRef({zoom, at: 0});
  const latest = useRef(zoom);
  const heightAt = useCallback((percent: number): number => (usual * percent) / 100, [usual]);

  const begin = useCallback(
    (focal: number) => {
      begun.current = {zoom: latest.current, at: hourUnder(scrolled.current, focal, above, heightAt(latest.current))};
      setPinching(true);
    },
    [above, heightAt],
  );
  /** The page is still being drawn for the last move: the fingers do not wait, so moves meanwhile are left out. */
  const busy = useSharedValue(false);
  const move = useCallback(
    (spread: number, focal: number) => {
      const next = zoomed(begun.current.zoom, spread, range);
      latest.current = next;
      const y = scrollFor(begun.current.at, focal, above, heightAt(next));
      scrolled.current = y;
      // Together, so the hours never move without the page.
      setZoom(next);
      setOffset({x: 0, y});
      requestAnimationFrame(() => {
        busy.value = false;
      });
    },
    [above, busy, heightAt, range],
  );
  const end = useCallback(() => {
    setPinching(false);
    preference.set(latest.current);
  }, [preference]);

  const drawn = useSharedValue({spread: 1, focal: 0});
  const middle = useSharedValue(0);
  const gesture = useMemo(
    () =>
      Gesture.Simultaneous(
        // The page's own scrolling, which would otherwise call the pinch off as soon as it begins to scroll.
        Gesture.Native(),
        Gesture.Pinch()
          .withTestId('hour-zoom')
          .onStart(({focalY}) => {
            drawn.value = {spread: 1, focal: focalY};
            middle.value = focalY;
            busy.value = false;
            scheduleOnRN(begin, focalY);
          })
          .onUpdate(({scale, focalY}) => {
            const isLifted = Math.abs(focalY - middle.value) > LIFTED;
            middle.value = focalY;
            if (isLifted) {
              return;
            }
            const {spread, focal} = drawn.value;
            if (busy.value || (Math.abs(scale - spread) < LEAST_SPREAD && Math.abs(focalY - focal) < LEAST_MOVE)) {
              return;
            }
            busy.value = true;
            drawn.value = {spread: scale, focal: focalY};
            scheduleOnRN(move, scale, focalY);
          })
          .onFinalize((_event, success) => {
            if (success) {
              scheduleOnRN(end);
            }
          }),
      ),
    [begin, busy, drawn, end, middle, move],
  );
  const follow = useCallback<OnScroll>(
    event => {
      scrolled.current = event.nativeEvent.contentOffset.y;
      onScroll?.(event);
    },
    [onScroll],
  );
  return {gesture, hour: heightAt(zoom), offset, pinching, onScroll: follow};
};
