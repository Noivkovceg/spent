/** How much of the window the keyboard covers, while it is up. */
import {Keyboard} from 'react-native';
import {act, renderHook} from '@testing-library/react-native';
import {useKeyboardHeight} from '../../../../src/ui/hooks/useKeyboardHeight';

afterEach(() => jest.restoreAllMocks());

it('follows the keyboard, and stops listening with its page', async () => {
  const listeners = new Map<string, (event: object) => void>();
  const remove = jest.fn();
  jest.spyOn(Keyboard, 'addListener').mockImplementation((event, listener) => {
    listeners.set(event, listener as (event: object) => void);
    return {remove} as never;
  });
  const {result, unmount} = await renderHook(() => useKeyboardHeight());
  expect(result.current).toBe(0);
  await act(async () => listeners.get('keyboardDidShow')?.({endCoordinates: {height: 280}}));
  expect(result.current).toBe(280);
  await act(async () => listeners.get('keyboardDidHide')?.({}));
  expect(result.current).toBe(0);
  await unmount();
  expect(remove).toHaveBeenCalledTimes(2);
});
