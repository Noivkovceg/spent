/** What an app is for: a tap applies it and closes, and "Not sorted" comes last. */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {APP_KINDS} from '../../../../../src/domain/appKinds';
import {AppKindSheet} from '../../../../../src/features/time/sheets/AppKindSheet';
import {renderWithTheme} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('../../../../../src/ui/molecules/CustomBottomSheet', () => require('../../../../harness/mocks/bottomSheet'));

it('a choice applies and closes', async () => {
  const hide = jest.spyOn(SheetManager, 'hide').mockResolvedValue(undefined);
  const onSelect = jest.fn();
  await renderWithTheme(
    <AppKindSheet sheetId="app-kind-sheet" payload={{name: 'Reader', current: 'other', onSelect}} />,
  );
  expect(screen.getAllByRole('radio')).toHaveLength(APP_KINDS.length);
  expect(screen.getAllByRole('radio').at(-1)).toBeChecked();
  await fireEvent.press(screen.getByRole('radio', {name: /^screenTime.kind.study/}));
  expect(onSelect.mock.calls).toEqual([['study']]);
  expect(hide).toHaveBeenCalledWith('app-kind-sheet');
});
