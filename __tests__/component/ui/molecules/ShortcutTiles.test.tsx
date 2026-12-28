/** The ways out of a tab to the pages under it (Spent, stage 1): four in a row, two to a line at large text. */
import React from 'react';
import {DeviceEventEmitter, Dimensions, StyleSheet} from 'react-native';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {ShortcutTiles} from '../../../../src/ui/molecules/ShortcutTiles';
import {renderWithTheme} from '../../../harness/render';

const changeTextSize = (fontScale: number) =>
  act(() => {
    const pixels = {width: 1080, height: 2400, scale: 2.625, fontScale, densityDpi: 420};
    DeviceEventEmitter.emit('didUpdateDimensions', {windowPhysicalPixels: pixels, screenPhysicalPixels: pixels});
  });
// React Native loads Dimensions lazily, and it subscribes to the native event only then.
beforeAll(() => {
  Dimensions.get('window');
});
afterAll(() => changeTextSize(1));

const onPress = jest.fn();
const tiles = ['Accounts', 'Debts', 'Bills', 'Categories'].map(label => ({
  key: label.toLowerCase(),
  icon: 'wallet' as const,
  label,
  onPress: () => onPress(label),
}));

it('each tile is a button named by its word and opens its own page', async () => {
  await changeTextSize(1);
  await renderWithTheme(<ShortcutTiles shortcuts={tiles} />);
  expect(screen.getAllByRole('button').map(tile => tile.props['accessibilityLabel'])).toEqual([
    'Accounts',
    'Debts',
    'Bills',
    'Categories',
  ]);
  await fireEvent.press(screen.getByRole('button', {name: 'Bills'}));
  expect(onPress.mock.calls).toEqual([['Bills']]);
  expect(screen.getByText('Bills').props['numberOfLines']).toBe(1);
});

it('at large text they stand two to a line, and a word may wrap instead of being cut', async () => {
  await changeTextSize(1.5);
  await renderWithTheme(<ShortcutTiles shortcuts={tiles} />);
  expect(StyleSheet.flatten(screen.getByTestId('shortcut-debts').props['style']).flexBasis).toBe('48%');
  expect(screen.getByText('Debts').props['numberOfLines']).toBeUndefined();
});
