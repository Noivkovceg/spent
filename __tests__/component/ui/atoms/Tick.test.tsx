/** The round tick (Spent): it says its state, and a fresh one sparks where one that was there does not. */
import {act, screen} from '@testing-library/react-native';
import {Tick} from '../../../../src/ui/atoms/Tick';
import {renderWithTheme} from '../../../harness/render';

const sparks = () => screen.queryByTestId('sparks', {includeHiddenElements: true});
const tick = (done: boolean) => <Tick done={done} label="Bread" onPress={() => undefined} />;

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('sparks when it is ticked, for a moment', async () => {
  await renderWithTheme(tick(false));
  expect(screen.getByRole('checkbox', {name: 'Bread', checked: false})).toBeTruthy();
  expect(sparks()).toBeNull();
  await screen.rerender(tick(true));
  expect(screen.getByRole('checkbox', {name: 'Bread', checked: true})).toBeTruthy();
  expect(sparks()).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(1000));
  expect(sparks()).toBeNull();
});

it('a list that opens with it ticked is quiet', async () => {
  await renderWithTheme(tick(true));
  expect(sparks()).toBeNull();
});
