/** One app's page (Spent) says what it counts as, and the sheet changes it. Real LokiJS database. */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import '../../../../../src/i18n';
import {getAppKinds} from '../../../../../src/data/services/appKindService';
import type {AppKind} from '../../../../../src/domain/appKinds';
import {AppUseScreen} from '../../../../../src/features/time/screens/AppUseScreen';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: {app: 'com.whatsapp', name: 'WhatsApp'}}),
}));

it('counts as what it is known for until the user says otherwise', async () => {
  const {userId} = await seedAccounts();
  const show = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
  await renderInApp(<AppUseScreen />);
  await fireEvent.press(await screen.findByRole('button', {name: 'Counts as, Chats and calls'}));
  const [sheet, options] = show.mock.calls.at(-1) ?? [];
  expect(sheet).toBe('app-kind-sheet');
  const {current, onSelect} = (options as {payload: {current: AppKind; onSelect: (kind: AppKind) => void}}).payload;
  expect(current).toBe('chat');
  await act(async () => onSelect('work'));
  expect(await screen.findByRole('button', {name: 'Counts as, Work and tools'})).toBeOnTheScreen();
  expect((await getAppKinds(userId)).get('com.whatsapp')).toBe('work');
});
