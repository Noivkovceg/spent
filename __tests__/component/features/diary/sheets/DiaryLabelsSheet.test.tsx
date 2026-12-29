/** An entry's labels (Spent): those used before to tap, and a new one to write. The app's own English. */
import '../../../../../src/i18n';
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {DiaryLabelsSheet} from '../../../../../src/features/diary/sheets/DiaryLabelsSheet';
import {renderWithTheme} from '../../../../harness/render';

jest.mock('../../../../../src/ui/molecules/CustomBottomSheet', () => require('../../../../harness/mocks/bottomSheet'));

const onChange = jest.fn();
beforeEach(() => {
  jest.spyOn(SheetManager, 'hide').mockResolvedValue(undefined);
  onChange.mockClear();
});
afterEach(() => jest.restoreAllMocks());
const show = (chosen: string[], known: string[]) =>
  renderWithTheme(<DiaryLabelsSheet sheetId="diary-labels-sheet" payload={{chosen, known, onChange}} />);
const label = (name: string) => screen.getByRole('checkbox', {name});
const type = async (words: string) => {
  await fireEvent.changeText(screen.getByPlaceholderText('New label'), words);
  await fireEvent(screen.getByPlaceholderText('New label'), 'submitEditing');
};

it('takes a label on and off, and each tap counts at once', async () => {
  await show(['Weather'], ['Ideas', 'Weather']);
  expect(label('Weather')).toBeChecked();
  await fireEvent.press(label('Ideas'));
  expect(onChange).toHaveBeenLastCalledWith(['Weather', 'Ideas']);
  await fireEvent.press(label('Weather'));
  expect(onChange).toHaveBeenLastCalledWith(['Ideas']);
  expect(label('Weather')).not.toBeChecked();
});

it('makes a new one, once, and knows one already there however it is written', async () => {
  await show([], ['Ideas']);
  await type('  Trips ');
  expect(onChange).toHaveBeenLastCalledWith(['Trips']);
  expect(label('Trips')).toBeChecked();
  await type('ideas');
  expect(onChange).toHaveBeenLastCalledWith(['Trips', 'Ideas']);
  onChange.mockClear();
  await type('TRIPS');
  await type('   ');
  expect(onChange).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByPlaceholderText('New label'), 'Work');
  await fireEvent.press(screen.getByRole('button', {name: 'Done'}));
  expect(onChange).toHaveBeenLastCalledWith(['Trips', 'Ideas', 'Work']);
  expect(SheetManager.hide).toHaveBeenCalled();
});

it('says what a label is for while there is none', async () => {
  await show([], []);
  expect(screen.getByText(/^A label keeps entries/)).toBeTruthy();
});
