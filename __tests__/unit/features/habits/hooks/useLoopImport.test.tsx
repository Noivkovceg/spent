/**
 * Bringing habits from Loop: the file picked, what is in it, then in with it. Nothing changes before the
 * last step, and every wrong file is told apart. The kept fixture, real services on LokiJS.
 */
import '../../../../../src/i18n';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {act} from '@testing-library/react-native';
import {errorCodes, pick} from '@react-native-documents/picker';
import RNFS from 'react-native-fs';
import {useLoopImport} from '../../../../../src/features/habits/hooks/useLoopImport';
import {database} from '../../../../../src/data/database/database';
import {createHabit, getHabits} from '../../../../../src/data/services/habitService';
import {requestStoragePermission} from '../../../../../src/platform/storagePermission';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {answerNextDialog, dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(),
  types: {allFiles: 'public.item'},
  errorCodes: {OPERATION_CANCELED: 'OPERATION_CANCELED'},
  isErrorWithCode: (error: object) => 'code' in error,
}));
jest.mock('../../../../../src/platform/storagePermission', () => ({
  requestStoragePermission: jest.fn(async () => true),
}));
const mockAsk = jest.fn(async () => undefined);
jest.mock('../../../../../src/features/habits/hooks/useAskForReminders', () => ({useAskForReminders: () => mockAsk}));
jest.mock('../../../../../src/ui/context/DialogContext', () => ({
  ...jest.requireActual('../../../../../src/ui/context/DialogContext'),
  ...require('../../../../harness/mocks/dialogs').dialogContextMock(),
}));

const FILE = readFileSync(join(__dirname, '..', '..', '..', '..', 'fixtures', 'loop', 'loop-backup.db'));
const picked = (over: object = {}) =>
  // The picker's answer has many more fields; the import reads these four.
  [{uri: 'content://loop.db', name: 'loop.db', size: FILE.length, error: null, ...over}] as never;
const contents = (bytes: Uint8Array) =>
  jest.mocked(RNFS.readFile).mockResolvedValue(Buffer.from(bytes).toString('base64'));

let seed: AccountsSeed;
beforeEach(async () => {
  seed = await seedAccounts();
  resetDialogs();
  mockAsk.mockClear();
  jest.mocked(pick).mockReset().mockResolvedValue(picked());
  contents(FILE);
});
const start = async () => {
  const {result} = await renderHookInApp(useLoopImport);
  await act(async () => result.current.choose());
  return result;
};

it('shows what is in the file and changes nothing until told; then says what was added', async () => {
  await createHabit(seed.userId, {title: 'run', color: ''});
  const result = await start();
  const {state} = result.current;
  expect(state).toMatchObject({step: 'found', days: 202 + 2 + 1});
  expect(state.step === 'found' && state.found.map(({habit, known}) => [habit.fields.title, known])).toEqual([
    ['Run', true],
    ['Read ёлка', false],
    ['Kilometres', false],
  ]);
  expect(await getHabits(seed.userId, true)).toHaveLength(1);
  await act(async () => result.current.bring());
  expect(result.current.state).toEqual({step: 'done', brought: {habits: 2, days: 205}});
  expect(await getHabits(seed.userId, true)).toHaveLength(3);
  // One of them has a reminder.
  expect(mockAsk).toHaveBeenCalledTimes(1);
});

it('the same file a second time adds nothing and asks nothing', async () => {
  const first = await start();
  await act(async () => first.current.bring());
  mockAsk.mockClear();
  const again = await start();
  await act(async () => again.current.bring());
  expect(again.current.state).toEqual({step: 'done', brought: {habits: 0, days: 0}});
  expect(mockAsk).not.toHaveBeenCalled();
});

it('tells a wrong file apart, in words, and changes nothing', async () => {
  const refusals: string[] = [];
  const said = async () => {
    const {state} = (await start()).current;
    refusals.push(state.step === 'choose' ? (state.refusal ?? '') : state.step);
  };
  contents(Buffer.from('PK\u0003\u0004'));
  await said();
  contents(Buffer.from('a letter'));
  await said();
  contents(FILE.subarray(0, 3000));
  await said();
  jest.mocked(pick).mockResolvedValue(picked({size: 40 * 1024 * 1024}));
  await said();
  jest.mocked(pick).mockResolvedValue(picked({uri: 'file:///%E0%A4%A'}));
  await said();
  jest.mocked(pick).mockResolvedValue(picked({error: 'gone'}));
  await said();
  jest.mocked(pick).mockRejectedValue(new Error('no picker'));
  await said();
  expect(refusals.map(words => words.slice(0, 38))).toEqual([
    "This is Loop's export as tables. Choos",
    'This is not a backup from Loop Habit T',
    'This file is damaged and cannot be rea',
    'This file is 40 MB. Spent can read fil',
    "Spent couldn't read this file's locati",
    "Spent couldn't open this file. Copy it",
    "Spent couldn't open this file. Copy it",
  ]);
  expect(await getHabits(seed.userId, true)).toEqual([]);
});

it('Cancel in the picker leaves the page as it was', async () => {
  jest.mocked(pick).mockRejectedValue(Object.assign(new Error('cancel'), {code: errorCodes.OPERATION_CANCELED}));
  expect((await start()).current.state).toEqual({step: 'choose', refusal: null});
});

it('without the right to read files it offers the phone’s settings', async () => {
  jest.mocked(requestStoragePermission).mockResolvedValueOnce(false);
  answerNextDialog(false);
  await start();
  expect(dialogsSaid()).toHaveLength(1);
  expect(pick).not.toHaveBeenCalled();
});

it('when the writing fails nothing was changed, and it says so', async () => {
  const result = await start();
  jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
  await act(async () => result.current.bring());
  expect(result.current.state).toMatchObject({step: 'choose', refusal: expect.stringContaining('nothing was changed')});
  expect(await getHabits(seed.userId, true)).toEqual([]);
});
