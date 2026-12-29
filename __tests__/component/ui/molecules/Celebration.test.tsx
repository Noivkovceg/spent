/** Confetti over the page (Spent): for a moment, touching nothing, and not where motion is turned off. */
import {act, screen} from '@testing-library/react-native';
import {celebrate} from '../../../../src/ui/celebrate';
import {Celebration} from '../../../../src/ui/molecules/Celebration';
import {renderWithTheme} from '../../../harness/render';

let mockStill = false;
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  useReducedMotion: () => mockStill,
}));
const shown = () => screen.queryByTestId('celebration', {includeHiddenElements: true});

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  mockStill = false;
  jest.useRealTimers();
});

it('is there for a moment, lets every tap through and is not read out', async () => {
  await renderWithTheme(<Celebration />);
  expect(shown()).toBeNull();
  await act(async () => celebrate('one'));
  expect(shown()?.props).toMatchObject({pointerEvents: 'none', importantForAccessibility: 'no-hide-descendants'});
  await act(async () => jest.advanceTimersByTime(3000));
  expect(shown()).toBeNull();
});

it('does not come where motion is turned off', async () => {
  mockStill = true;
  await renderWithTheme(<Celebration />);
  await act(async () => celebrate('two'));
  expect(shown()).toBeNull();
});
