/** The lock follows the app for as long as the view that draws it is there, and tells it what to cover. */
import {act, renderHook} from '@testing-library/react-native';
import {useAppLock} from '../../../../src/ui/hooks/useAppLock';
import {appLockPreference} from '../../../../src/platform/appLockPreference';

const mockAsk = jest.fn<Promise<string>, [string]>();
jest.mock('../../../../src/native/specs/NativeAppLock', () => ({
  __esModule: true,
  // Read at call time: imports are hoisted above this file's const, so the factory runs first.
  default: {ask: (title: string) => mockAsk(title), takeAwayMs: () => 0, setSecure: () => undefined},
}));

it('asks at once when it begins locked, and again from the button', async () => {
  appLockPreference.set(true);
  mockAsk.mockResolvedValueOnce('dismissed').mockResolvedValueOnce('passed');
  const {result, unmount} = await renderHook(() => useAppLock());
  await act(async () => undefined);
  expect(mockAsk).toHaveBeenCalledTimes(1);
  expect(result.current.cover).toBe('locked');
  await act(async () => result.current.unlock());
  expect(mockAsk).toHaveBeenCalledTimes(2);
  expect(result.current.cover).toBe('open');
  await unmount();
  // Its next window begins covered, until it is known how long it was gone.
  const next = await renderHook(() => useAppLock());
  expect(next.result.current.cover).toBe('open');
  expect(mockAsk).toHaveBeenCalledTimes(2);
});
