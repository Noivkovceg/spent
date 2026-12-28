/**
 * The accent colour (Spent, stage 1): a tap recolours the app at once and is kept, and the sheet stays
 * open, because colours are chosen by trying a few. Done closes it.
 */
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {AccentPickerSheet} from '../../../../../src/features/settings/sheets/AccentPickerSheet';
import {useThemeColors} from '../../../../../src/ui/hooks/useThemeColors';
import {accentPreference} from '../../../../../src/ui/accentPreference';
import {ACCENTS, ACCENT_NAMES} from '../../../../../src/ui/accents';
import {renderWithTheme} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/ui/molecules/CustomBottomSheet', () => require('../../../../harness/mocks/bottomSheet'));

let hide: jest.SpyInstance;
beforeEach(() => {
  hide = jest.spyOn(SheetManager, 'hide').mockResolvedValue(undefined);
});
afterEach(async () => {
  jest.restoreAllMocks();
  await act(async () => accentPreference.set(ACCENT_NAMES[0]));
});

/** Something of the app behind the sheet, in the accent. */
const Behind = () => <Text style={{color: useThemeColors().accent}}>behind</Text>;
const colourBehind = () => StyleSheet.flatten(screen.getByText('behind').props['style']).color;

it('offers every accent; a tap recolours the app behind it at once, is kept, and leaves the sheet open', async () => {
  await renderWithTheme(
    <>
      <Behind />
      <AccentPickerSheet sheetId="accent-picker-sheet" />
    </>,
  );
  expect(screen.getAllByRole('radio').map(one => one.props['accessibilityLabel'])).toEqual(
    ACCENT_NAMES.map(name => `settings.accents.${name}`),
  );
  expect(screen.getByRole('radio', {name: 'settings.accents.green'})).toBeChecked();

  for (const name of ['violet', 'copper'] as const) {
    await fireEvent.press(screen.getByRole('radio', {name: `settings.accents.${name}`}));
    expect(screen.getByRole('radio', {checked: true}).props['accessibilityLabel']).toBe(`settings.accents.${name}`);
    expect(colourBehind()).toBe(ACCENTS[name].light.accent);
    expect(accentPreference.get()).toBe(name);
  }
  expect(hide).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', {name: 'common.done'}));
  expect(hide).toHaveBeenCalledWith('accent-picker-sheet');
});
