/** A finger on a field of colours is told as a share of the field, also when it slides off it. */
import React from 'react';
import {View} from 'react-native';
import {act, fireEvent, render, screen} from '@testing-library/react-native';
import {GestureDetector, GestureHandlerRootView, State} from 'react-native-gesture-handler';
import {fireGestureHandler, getByGestureTestId} from 'react-native-gesture-handler/jest-utils';
import {useColorDrag} from '../../../../../src/features/settings/hooks/useColorDrag';

const onMove = jest.fn();
const onLift = jest.fn();

const Field = () => {
  const {gesture, onLayout} = useColorDrag('field', onMove, onLift);
  return (
    <GestureHandlerRootView>
      <GestureDetector gesture={gesture}>
        <View testID="field-view" onLayout={onLayout} />
      </GestureDetector>
    </GestureHandlerRootView>
  );
};
const slide = () =>
  act(async () =>
    fireGestureHandler(getByGestureTestId('field'), [
      {state: State.BEGAN, x: 50, y: 50},
      {state: State.ACTIVE, x: 100, y: 50},
      {state: State.ACTIVE, x: 260, y: -20},
      {state: State.END, x: 260, y: -20},
    ]),
  );

it('says nothing before its size is known, then every place and where the finger was lifted', async () => {
  await render(<Field />);
  await slide();
  expect(onMove).not.toHaveBeenCalled();
  expect(onLift).not.toHaveBeenCalled();

  await fireEvent(screen.getByTestId('field-view'), 'layout', {
    nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 100}},
  });
  await slide();
  expect(onMove).toHaveBeenCalledWith({x: 0.25, y: 0.5});
  expect(onMove).toHaveBeenLastCalledWith({x: 1, y: 0});
  expect(onLift.mock.calls).toEqual([[{x: 1, y: 0}]]);
});
