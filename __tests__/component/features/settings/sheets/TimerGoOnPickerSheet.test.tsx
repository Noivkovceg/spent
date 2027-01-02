/** What continuing does with the time since the stop: a tap applies it and closes. */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {TimerGoOnPickerSheet} from '../../../../../src/features/settings/sheets/TimerGoOnPickerSheet';
import {renderWithTheme} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/ui/molecules/CustomBottomSheet', () => require('../../../../harness/mocks/bottomSheet'));

let hide: jest.SpyInstance;
beforeEach(() => {
  hide = jest.spyOn(SheetManager, 'hide').mockResolvedValue(undefined);
});
afterEach(() => jest.restoreAllMocks());

it('a choice applies and closes', async () => {
  const onSelect = jest.fn();
  await renderWithTheme(
    <TimerGoOnPickerSheet sheetId="timer-go-on-picker-sheet" payload={{current: 'ask', onSelect}} />,
  );
  expect(screen.getAllByRole('radio')).toHaveLength(3);
  await fireEvent.press(screen.getByRole('radio', {name: /^settings.timerGoOn_fresh/}));
  expect(onSelect.mock.calls).toEqual([['fresh']]);
  expect(hide).toHaveBeenCalledWith('timer-go-on-picker-sheet');
});
