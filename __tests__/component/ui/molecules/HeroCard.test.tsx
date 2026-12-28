/** The one deep card of a screen (Spent, stage 1): a figure on the accent's dark tone, read out whole. */
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import {fireEvent, screen} from '@testing-library/react-native';
import {HeroCard} from '../../../../src/ui/molecules/HeroCard';
import {renderWithTheme, themeColors} from '../../../harness/render';

it('shows its figure with the words around it, said together as one', async () => {
  const colors = await themeColors();
  await renderWithTheme(
    <HeroCard testID="card" label="Time today" figure="2 h" note="Nothing planned" trailing={<Text>beside</Text>}>
      <Text>below</Text>
    </HeroCard>,
  );
  expect(screen.getByLabelText('Time today, 2 h, Nothing planned')).toBeTruthy();
  expect(screen.getByText('beside')).toBeTruthy();
  expect(screen.getByText('below')).toBeTruthy();
  expect(StyleSheet.flatten(screen.getByTestId('card').props['style']).backgroundColor).toBe(colors.hero);
  // Not something to press unless it opens something.
  expect(screen.queryByRole('button')).toBeNull();
});

it('is a button when it opens something, and says the words it is given in place of its own', async () => {
  const onPress = jest.fn();
  await renderWithTheme(
    <HeroCard label="Running" figure="1:04:07" onPress={onPress} accessibilityLabel="Walk, 1 h 4 min" />,
  );
  expect(screen.queryByLabelText(/1:04:07/)).toBeNull();
  await fireEvent.press(screen.getByRole('button', {name: 'Walk, 1 h 4 min'}));
  expect(onPress).toHaveBeenCalledTimes(1);
});
