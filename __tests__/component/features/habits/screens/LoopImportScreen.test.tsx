/** Bringing habits from Loop: the steps, what a file has in it, and what was added (Spent, stage 3). */
import '../../../../../src/i18n';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import {pick} from '@react-native-documents/picker';
import RNFS from 'react-native-fs';
import {LoopImportScreen} from '../../../../../src/features/habits/screens/LoopImportScreen';
import {getHabits} from '../../../../../src/data/services/habitService';
import {goBack} from '../../../../../src/platform/navigationUtils';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderInApp} from '../../../../harness/render';

jest.mock('../../../../../src/platform/navigationUtils', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('../../../../../src/platform/storagePermission', () => ({
  requestStoragePermission: jest.fn(async () => true),
}));
jest.mock('../../../../../src/pro/producers', () => ({rerunProducers: jest.fn(async () => undefined)}));

jest.setTimeout(30_000);

const FILE = readFileSync(join(__dirname, '..', '..', '..', '..', 'fixtures', 'loop', 'loop-backup.db'));
let seed: AccountsSeed;
beforeEach(async () => {
  seed = await seedAccounts();
  // The picker's answer has many more fields; the import reads these four.
  jest.mocked(pick).mockResolvedValue([{uri: 'content://loop.db', name: 'loop.db', size: 5, error: null}] as never);
});
const contents = (bytes: Uint8Array) =>
  jest.mocked(RNFS.readFile).mockResolvedValue(Buffer.from(bytes).toString('base64'));
const press = (name: string) => fireEvent.press(screen.getByRole('button', {name}));

it('says how to make the file, shows what is in it, and adds it only when told', async () => {
  contents(FILE);
  await renderInApp(<LoopImportScreen />);
  expect(screen.getByText('In Loop, open its settings')).toBeTruthy();
  await press('Choose the file');
  expect(await screen.findByText('3 habits found')).toBeTruthy();
  expect(screen.getByText('With 205 days of history. Nothing is added until you say so.')).toBeTruthy();
  expect(screen.getByText('3 times a week')).toBeTruthy();
  expect(screen.getByText('Archived')).toBeTruthy();
  expect(await getHabits(seed.userId, true)).toEqual([]);
  await press('Bring them in');
  expect(await screen.findByText('3 habits added')).toBeTruthy();
  expect(screen.getByText('205 days of history added')).toBeTruthy();
  await press('Done');
  expect(goBack).toHaveBeenCalled();
});

it('a second time it says that everything is here already', async () => {
  contents(FILE);
  await renderInApp(<LoopImportScreen />);
  await press('Choose the file');
  await screen.findByText('3 habits found');
  await press('Bring them in');
  await screen.findByText('3 habits added');
  await screen.unmount();
  await renderInApp(<LoopImportScreen />);
  await press('Choose the file');
  await waitFor(() => expect(screen.getAllByText('Already here: only missing days are added')).toHaveLength(3));
  await press('Bring them in');
  expect(await screen.findByText('Everything in this file was here already')).toBeTruthy();
});

it('a wrong file is told in words, and another can be chosen', async () => {
  contents(Buffer.from('a letter'));
  await renderInApp(<LoopImportScreen />);
  await press('Choose the file');
  expect(await screen.findByText(/^This is not a backup from Loop Habit Tracker/)).toBeTruthy();
  contents(FILE);
  await press('Choose the file');
  expect(await screen.findByText('3 habits found')).toBeTruthy();
});
