/** After how long a running timer is asked about: a tap applies it and closes; "Never" is one of the choices. */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {TimerAskPickerSheet} from '../../../../../src/features/settings/sheets/TimerAskPickerSheet';
import {renderWithTheme} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/ui/molecules/CustomBottomSheet', () => require('../../../../harness/mocks/bottomSheet'));

let hide: jest.SpyInstance;
beforeEach(() => {
  hide = jest.spyOn(SheetManager, 'hide').mockResolvedValue(undefined);
});
afterEach(() => jest.restoreAllMocks());

it('"Never" applies as 0 hours and closes', async () => {
  const onSelect = jest.fn();
  await renderWithTheme(<TimerAskPickerSheet sheetId="timer-ask-picker-sheet" payload={{current: 3, onSelect}} />);
  expect(screen.getAllByRole('radio')).toHaveLength(7);
  await fireEvent.press(screen.getByRole('radio', {name: 'settings.timerAskNever'}));
  expect(onSelect.mock.calls).toEqual([[0]]);
  expect(hide).toHaveBeenCalledWith('timer-ask-picker-sheet');
});
