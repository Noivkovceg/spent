/** Whether the phone's screen time may be read: known only by asking, so asked again on every way back. */
import {AppState} from 'react-native';
import {act} from '@testing-library/react-native';
import * as phone from '../../../../../src/data/screenTime';
import {useScreenAccess} from '../../../../../src/features/time/hooks/useScreenAccess';
import * as errorLog from '../../../../../src/platform/errorLog';
import {renderHookInApp} from '../../../../harness/render';

/** Everybody who asked to be told, the hook among them. */
let listeners: Set<(state: string) => void>;
const tell = (state: string) => listeners.forEach(listener => listener(state));
beforeEach(() => {
  listeners = new Set();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const told = listener as (state: string) => void;
    listeners.add(told);
    return {remove: () => listeners.delete(told)} as unknown as ReturnType<typeof AppState.addEventListener>; // the one thing read of it
  });
});
afterEach(() => jest.restoreAllMocks());

it('is not known at first, then what the phone says, each time the app comes back', async () => {
  const allowed = jest.spyOn(phone, 'screenTimeAllowed').mockResolvedValue(false);
  const open = jest.spyOn(phone, 'openScreenTimeAccess').mockResolvedValue(undefined);
  const {result, unmount} = await renderHookInApp(() => useScreenAccess());
  await act(async () => undefined);
  expect(result.current.allowed).toBe(false);
  await act(async () => result.current.ask());
  expect(open).toHaveBeenCalledTimes(1);
  allowed.mockResolvedValue(true);
  await act(async () => tell('background'));
  expect(result.current.allowed).toBe(false);
  await act(async () => tell('active'));
  expect(result.current.allowed).toBe(true);
  await unmount();
  const asked = allowed.mock.calls.length;
  await act(async () => tell('active'));
  expect(allowed).toHaveBeenCalledTimes(asked);
});

it('a phone that does not answer is logged, and nothing is claimed', async () => {
  jest.spyOn(phone, 'screenTimeAllowed').mockRejectedValue(new Error('failed'));
  const logged = jest.spyOn(errorLog, 'appendErrorLog').mockImplementation(() => undefined);
  const {result} = await renderHookInApp(() => useScreenAccess());
  await act(async () => undefined);
  expect(result.current.allowed).toBeNull();
  expect(logged).toHaveBeenCalledTimes(1);
});
