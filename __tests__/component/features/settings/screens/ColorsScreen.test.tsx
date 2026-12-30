/**
 * Settings → Colours (Spent 3.3): any colour for six parts of the app. The small picture follows the
 * finger, the app takes the colour when it is lifted, and Spent's own are one tap away.
 */
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {GestureHandlerRootView, State} from 'react-native-gesture-handler';
import {fireGestureHandler, getByGestureTestId} from 'react-native-gesture-handler/jest-utils';
import {ColorsScreen} from '../../../../../src/features/settings/screens/ColorsScreen';
import {accentPreference} from '../../../../../src/ui/accentPreference';
import {ACCENTS, ACCENT_NAMES} from '../../../../../src/ui/accents';
import {useThemeColors} from '../../../../../src/ui/hooks/useThemeColors';
import {NO_OWN_COLORS, ownColorsPreference} from '../../../../../src/ui/ownColors';
import {renderWithTheme} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));

afterEach(async () => {
  await act(async () => {
    ownColorsPreference.set(NO_OWN_COLORS);
    accentPreference.set('green');
  });
});

/** Something of the app behind the page. */
const Behind = () => {
  const colors = useThemeColors();
  return <Text style={{color: colors.accent, backgroundColor: colors.primaryBackground}}>behind</Text>;
};
const behind = () => StyleSheet.flatten(screen.getByText('behind').props['style']);
const previewPage = () => StyleSheet.flatten(screen.getByTestId('color-preview').props['style']).backgroundColor;

const show = async () => {
  await renderWithTheme(
    <GestureHandlerRootView>
      <Behind />
      <ColorsScreen />
    </GestureHandlerRootView>,
  );
  for (const [id, height] of [
    ['color-square', 200],
    ['color-hue', 48],
  ] as const) {
    await fireEvent(screen.getByTestId(id), 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 300, height}}});
  }
};
const slide = (id: string, to: {x: number; y: number}) =>
  act(async () =>
    fireGestureHandler(getByGestureTestId(id), [
      {state: State.BEGAN, x: 10, y: 10},
      {state: State.ACTIVE, x: 20, y: 20},
      {state: State.ACTIVE, ...to},
      {state: State.END, ...to},
    ]),
  );
const swipe = (id: string, actionName: 'increment' | 'decrement') =>
  fireEvent(screen.getByTestId(id), 'accessibilityAction', {nativeEvent: {actionName}});

it('offers the ready accents; a tap recolours the app at once', async () => {
  await show();
  expect(screen.getByTestId('accent-green')).toBeChecked();
  for (const name of ACCENT_NAMES) {
    await fireEvent.press(screen.getByTestId(`accent-${name}`));
    expect(behind().color).toBe(ACCENTS[name].light.accent);
  }
  expect(accentPreference.get()).toBe('graphite');
});

it('takes any colour from the square and the strip, in the theme that is on', async () => {
  await show();
  await fireEvent.press(screen.getByTestId('color-slot-page'));
  expect(screen.queryByTestId('accent-green')).toBeNull();
  await slide('color-square', {x: 300, y: 0});
  const strong = ownColorsPreference.get().light.page;
  expect(strong).toBeDefined();
  expect(behind().backgroundColor).toBe(strong);
  expect(previewPage()).toBe(strong);
  expect(ownColorsPreference.get().dark).toEqual({});

  await slide('color-hue', {x: 200, y: 20});
  expect(ownColorsPreference.get().light.page).toBe('#A6A6FF');
});

it('takes a typed code, and says when it is none', async () => {
  await show();
  const code = screen.getByLabelText('colors.code');
  await fireEvent.changeText(code, 'green');
  await fireEvent(code, 'blur');
  expect(screen.getByText('colors.noCode')).toBeOnTheScreen();
  expect(ownColorsPreference.get()).toEqual(NO_OWN_COLORS);

  await fireEvent.changeText(code, '#7a1fa2');
  await fireEvent(code, 'submitEditing');
  expect(ownColorsPreference.get().accent).toBe('#7A1FA2');
  expect(behind().color).toBe('#7A1FA2');
  // None of the eight is on now; one of them takes its place again.
  expect(screen.getByTestId('accent-green')).not.toBeChecked();
  await fireEvent.press(screen.getByTestId('accent-blue'));
  expect(ownColorsPreference.get().accent).toBeUndefined();
  expect(screen.getByTestId('accent-blue')).toBeChecked();
});

it('says when a colour is shown darker than it was picked', async () => {
  await show();
  const code = screen.getByLabelText('colors.code');
  await fireEvent.changeText(code, '#FFFF00');
  await fireEvent(code, 'blur');
  expect(screen.getByText('colors.darker')).toBeOnTheScreen();
});

it('can be used with a screen reader', async () => {
  await show();
  await swipe('color-square', 'decrement');
  const darker = ownColorsPreference.get().accent;
  expect(darker).toBeDefined();
  await swipe('color-hue', 'increment');
  expect(ownColorsPreference.get().accent).not.toBe(darker);
});

it('gives one colour back, or all of them, and brings them back', async () => {
  await act(async () => ownColorsPreference.set({accent: '#7A1FA2', light: {page: '#FFF0E0'}, dark: {}}));
  await show();
  await fireEvent.press(screen.getByText('colors.back.accent'));
  expect(ownColorsPreference.get()).toEqual({light: {page: '#FFF0E0'}, dark: {}});

  await fireEvent.press(screen.getByText('colors.allBack'));
  expect(ownColorsPreference.get()).toEqual(NO_OWN_COLORS);
  await fireEvent.press(screen.getByText('colors.undo'));
  expect(ownColorsPreference.get()).toEqual({light: {page: '#FFF0E0'}, dark: {}});
});
