/** A chart's bar (Spent, stage 1): as long as its share of the room, and it follows a new share. */
import React from 'react';
import {StyleSheet} from 'react-native';
import {screen} from '@testing-library/react-native';
import {GrowBar} from '../../../../src/ui/atoms/GrowBar';
import {renderWithTheme} from '../../../harness/render';

// The library's own mock makes a new shared value on every render; this one is kept, as on a phone.
jest.mock('react-native-reanimated', () => {
  const {useState} = require('react');
  return {
    ...jest.requireActual('react-native-reanimated/mock'),
    useSharedValue: (first: number) => useState(() => ({value: first}))[0],
  };
});

const style = () => StyleSheet.flatten(screen.getByTestId('bar').props['style']);

it.each([
  ['up', {height: '40%', width: '100%'}, {height: '75%'}],
  ['along', {width: '40%', height: '100%'}, {width: '75%'}],
] as const)('grows %s to its share, and on to a new one', async (direction, first, next) => {
  const bar = (share: number) => <GrowBar testID="bar" direction={direction} share={share} color="#123456" />;
  await renderWithTheme(bar(0.4));
  // The animation's end is drawn on the next render: jest has no UI thread to run its frames.
  await screen.rerender(bar(0.4));
  expect(style()).toMatchObject({...first, backgroundColor: '#123456'});
  await screen.rerender(bar(0.75));
  await screen.rerender(bar(0.75));
  expect(style()).toMatchObject(next);
});
