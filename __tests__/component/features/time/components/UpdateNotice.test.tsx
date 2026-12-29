/** Today's card about a newer Spent: its two answers. When it shows is ui/hooks/useUpdates's. */
import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import {UpdateNotice} from '../../../../../src/features/time/components/UpdateNotice';
import {updatesNotNowPreference} from '../../../../../src/platform/updatePreferences';
import {updatesHere} from '../../../../../src/data/updates';
import '../../../../../src/i18n';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/data/updates', () => ({
  updatesHere: jest.fn(() => 'install'),
  getUpdateState: jest.fn().mockReturnValue({phase: 'found', version: '3.2.0'}),
  subscribeUpdateState: () => () => undefined,
}));

const open = jest.fn();
beforeEach(() => {
  open.mockClear();
  updatesNotNowPreference.set(null);
});

it('opens the page, and "Not now" puts it away', async () => {
  await renderInApp(<UpdateNotice onOpen={open} />);
  expect(screen.getByText('Spent 3.2.0 is out')).toBeOnTheScreen();
  expect(screen.getByText(/everything you wrote down stays/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', {name: 'See it'}));
  expect(open).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByRole('button', {name: 'Not now'}));
  expect(screen.queryByText('Spent 3.2.0 is out')).toBeNull();
});

it('does not promise to replace a copy it cannot replace', async () => {
  jest.mocked(updatesHere).mockReturnValue('page');
  await renderInApp(<UpdateNotice onOpen={open} />);
  expect(screen.getByText(/cannot replace it/)).toBeOnTheScreen();
});
