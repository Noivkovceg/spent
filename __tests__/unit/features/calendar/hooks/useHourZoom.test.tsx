/** Two fingers spread the hours: how tall they get, that it is remembered, and that a lifted finger moves nothing. */
import {act} from '@testing-library/react-native';
import {State} from 'react-native-gesture-handler';
import {fireGestureHandler, getByGestureTestId} from 'react-native-gesture-handler/jest-utils';
import React from 'react';
import {View} from 'react-native';
import {GestureDetector} from 'react-native-gesture-handler';
import {useHourZoom} from '../../../../../src/features/calendar/hooks/useHourZoom';
import {dayZoomPreference} from '../../../../../src/platform/calendarZoomPreference';
import {renderInApp} from '../../../../harness/render';

const RANGE = {least: 50, most: 400};
let zoom: ReturnType<typeof useHourZoom>;
const Page = () => {
  zoom = useHourZoom({preference: dayZoomPreference, range: RANGE, usual: 60, above: 0, onScroll: undefined});
  return (
    <GestureDetector gesture={zoom.gesture}>
      <View />
    </GestureDetector>
  );
};
const pinch = (scale: number, last: number) =>
  act(async () => {
    fireGestureHandler(getByGestureTestId('hour-zoom'), [
      {state: State.BEGAN, scale: 1, focalY: 120},
      {state: State.ACTIVE, scale: 1, focalY: 120},
      {scale, focalY: 120},
      {scale, focalY: last},
      {state: State.END, scale, focalY: last},
    ]);
    await jest.advanceTimersByTimeAsync(50);
  });

beforeEach(() => {
  jest.useFakeTimers();
  dayZoomPreference.set(100);
});
afterEach(() => jest.useRealTimers());

it('makes the hours twice as tall about the place between the fingers, and remembers it', async () => {
  await renderInApp(<Page />);
  expect([zoom.hour, zoom.offset]).toEqual([60, null]);
  await pinch(2, 120);
  // Two o'clock was 120 down the page; it is 240 down now, so the page went 120 further.
  expect([zoom.hour, zoom.offset?.y, zoom.pinching, dayZoomPreference.get()]).toEqual([120, 120, false, 200]);
});

it('stays where it is when one finger is lifted first', async () => {
  await renderInApp(<Page />);
  await pinch(2, 320);
  expect([zoom.hour, zoom.offset?.y]).toEqual([120, 120]);
});
