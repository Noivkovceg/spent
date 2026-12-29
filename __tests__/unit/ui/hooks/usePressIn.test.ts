/** A button that gives under the finger and comes back (Spent). */
import {act, renderHook} from '@testing-library/react-native';
import {usePressIn} from '../../../../src/ui/hooks/usePressIn';

const mockTiming = jest.fn((to: number) => to);
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  withTiming: (to: number, how: unknown) => {
    mockTiming(to);
    expect(how).toMatchObject({reduceMotion: 'system'});
    return to;
  },
}));

it('goes in as deep as it is told, and all the way back', async () => {
  const {result} = await renderHook(() => usePressIn(0.9));
  await act(async () => result.current.onPressIn());
  expect(mockTiming).toHaveBeenLastCalledWith(0.9);
  await act(async () => result.current.onPressOut());
  expect(mockTiming).toHaveBeenLastCalledWith(1);
});
