/**
 * The currency sheet's two uses: Settings picks and saves; a form names the currencies to list first,
 * and one tap picks and closes.
 */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {SheetManager, type SheetProps} from 'react-native-actions-sheet';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {CurrencyPickerSheet} from '../../../../../src/features/settings/sheets/CurrencyPickerSheet';
import {renderWithTheme} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/ui/molecules/CustomBottomSheet', () => require('../../../../harness/mocks/bottomSheet'));

const hide = jest.spyOn(SheetManager, 'hide').mockResolvedValue(undefined as never);
afterEach(() => hide.mockClear());

/** The grid scrolls with the sheet's own list, which wants the gesture root the app has around it. */
const open = (payload: SheetProps<'currency-picker-sheet'>['payload']) =>
  renderWithTheme(
    <GestureHandlerRootView>
      <CurrencyPickerSheet sheetId="currency-picker-sheet" payload={payload} />
    </GestureHandlerRootView>,
  );

const names = () =>
  screen
    .getAllByRole('button')
    .map(button => String(button.props['accessibilityLabel'] ?? ''))
    .filter(label => /\([A-Z]{3}\)$/.test(label));

it('in a form: the named ones first, and a tap picks and closes with no Save', async () => {
  const onSelect = jest.fn();
  await open({title: 'Which one?', first: ['TMT', 'USD', 'TMT', 'EUR'], closeOnPick: true, onSelect});
  expect(names().slice(0, 3)).toEqual(['Turkmenistani Manat (TMT)', 'US Dollar (USD)', 'Euro (EUR)']);
  expect(screen.queryByText('common.save')).toBeNull();
  await fireEvent.press(screen.getByRole('button', {name: 'US Dollar (USD)'}));
  expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({code: 'USD', symbol: '$'}));
  expect(hide).toHaveBeenCalledWith('currency-picker-sheet');
});

it('in Settings: a tap only marks it, and Save hands it on', async () => {
  const onSelect = jest.fn();
  await open({onSelect});
  await fireEvent.changeText(screen.getByPlaceholderText('sheets.searchCurrency'), 'manat');
  await fireEvent.press(screen.getByRole('button', {name: 'Turkmenistani Manat (TMT)'}));
  expect(onSelect).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('common.save'));
  expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({code: 'TMT'}));
});
