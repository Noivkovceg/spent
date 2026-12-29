/** What the app shows of a newer Spent: the state as it changes, and Today's card once for each version. */
import {act, renderHook} from '@testing-library/react-native';
import {updatesHere, type UpdateState} from '../../../../src/data/updates';
import {updatesNotNowPreference} from '../../../../src/platform/updatePreferences';
import {useUpdateNotice, useUpdates} from '../../../../src/ui/hooks/useUpdates';

let mockState: UpdateState = {phase: 'idle'};
let mockTell: () => void = () => undefined;
jest.mock('../../../../src/data/updates', () => ({
  updatesHere: jest.fn(() => 'install'),
  getUpdateState: () => mockState,
  subscribeUpdateState: (listener: () => void) => {
    mockTell = listener;
    return () => undefined;
  },
}));

const becomes = (state: UpdateState) =>
  act(async () => {
    mockState = state;
    mockTell();
  });
beforeEach(() => {
  mockState = {phase: 'idle'};
  updatesNotNowPreference.set(null);
  jest.mocked(updatesHere).mockReturnValue('install');
});

it('follows the state', async () => {
  const {result} = await renderHook(() => useUpdates());
  expect(result.current).toEqual({here: 'install', state: {phase: 'idle'}});
  await becomes({phase: 'asking'});
  expect(result.current.state).toEqual({phase: 'asking'});
});

it('tells Today of each newer version once', async () => {
  const {result} = await renderHook(() => useUpdateNotice());
  expect(result.current.version).toBeNull();
  await becomes({phase: 'found', version: '3.2.0'});
  expect(result.current).toMatchObject({version: '3.2.0', replaces: true});
  await act(async () => result.current.notNow());
  expect(result.current.version).toBeNull();
  await becomes({phase: 'found', version: '3.3.0'});
  expect(result.current.version).toBe('3.3.0');
});

it('says nothing in a build without updates', async () => {
  jest.mocked(updatesHere).mockReturnValue('none');
  mockState = {phase: 'found', version: '3.2.0'};
  const {result} = await renderHook(() => useUpdateNotice());
  expect(result.current.version).toBeNull();
});
