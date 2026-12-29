/** The switch as Settings has it: offered where the phone can be asked, on once its lock was passed. */
import {act} from '@testing-library/react-native';
import {useAppLockSetting} from '../../../../../src/features/settings/hooks/useAppLockSetting';
import {getErrorLog} from '../../../../../src/platform/errorLog';
import {renderHookInApp} from '../../../../harness/render';

const mockAsk = jest.fn<Promise<string>, [string]>();
jest.mock('../../../../../src/native/specs/NativeAppLock', () => ({
  __esModule: true,
  // Read at call time: imports are hoisted above this file's const, so the factory runs first.
  default: {ask: (title: string) => mockAsk(title), takeAwayMs: () => 0, setSecure: () => undefined},
}));

it('moves with the phone’s answer, both ways', async () => {
  const {result} = await renderHookInApp(useAppLockSetting);
  expect(result.current).toMatchObject({offered: true, on: false});
  mockAsk.mockResolvedValue('passed');
  await act(async () => result.current.set(true));
  expect(result.current.on).toBe(true);
  mockAsk.mockResolvedValue('dismissed');
  await act(async () => result.current.set(false));
  expect(result.current.on).toBe(true);
  mockAsk.mockResolvedValue('passed');
  await act(async () => result.current.set(false));
  expect(result.current.on).toBe(false);
  expect(getErrorLog()).toEqual([]);
});
