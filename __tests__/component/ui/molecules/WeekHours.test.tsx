/** The week by hours: a tap says which square was meant. */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {WeekHours} from '../../../../src/ui/molecules/WeekHours';
import {renderInApp} from '../../../harness/render';

const rows = [{key: '1', label: 'Mon', hours: Array.from({length: 24}, (_, hour) => hour)}];
const touch = (locationX: number) => ({nativeEvent: {locationX}});

it('finds the hour under the finger, and keeps to the day at its ends', async () => {
  const pick = jest.fn();
  await renderInApp(<WeekHours rows={rows} spoken="The week" onPick={pick} />);
  const row = screen.getByTestId('week-hours-1', {includeHiddenElements: true});
  await fireEvent.press(row, touch(100));
  expect(pick).not.toHaveBeenCalled(); // not laid out yet
  // 32 for the day's name, then 24 squares of 10 with 2 before each.
  await fireEvent(screen.getByLabelText('The week'), 'layout', {nativeEvent: {layout: {width: 320}}});
  await fireEvent.press(row, touch(32 + 2 + 5));
  await fireEvent.press(row, touch(32 + 12 * 17 + 2 + 5));
  await fireEvent.press(row, touch(3));
  await fireEvent.press(row, touch(400));
  expect(pick.mock.calls.map(([at]) => at)).toEqual([0, 17, 0, 23].map(hour => ({key: '1', hour})));
});
