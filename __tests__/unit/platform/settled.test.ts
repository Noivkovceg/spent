/** Work that follows changes: once they have settled, and at once on the way out of the app. */
import {AppState, type AppStateStatus} from 'react-native';
import {whenSettled} from '../../../src/platform/settled';

let appIs: (state: AppStateStatus) => void = () => undefined;
const removed = jest.fn();
beforeEach(() => {
  jest.useFakeTimers();
  removed.mockClear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appIs = listener;
    return {remove: removed};
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('runs once after a burst of changes', () => {
  const work = jest.fn();
  const settled = whenSettled(work, 300);
  settled.ask();
  jest.advanceTimersByTime(200);
  settled.ask();
  jest.advanceTimersByTime(299);
  expect(work).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1);
  expect(work).toHaveBeenCalledTimes(1);
});

it('does not wait when the app goes out of sight, nor while it is there', () => {
  const work = jest.fn();
  const back = jest.fn();
  const settled = whenSettled(work, 300, back);
  appIs('background');
  expect(work).not.toHaveBeenCalled(); // nothing was waiting
  settled.ask();
  expect(work).toHaveBeenCalledTimes(1);
  appIs('active');
  expect(back).toHaveBeenCalledTimes(1);
  settled.ask();
  appIs('inactive');
  expect(work).toHaveBeenCalledTimes(2);
  jest.advanceTimersByTime(1000);
  expect(work).toHaveBeenCalledTimes(2);
});

it('does nothing more once stopped', () => {
  const work = jest.fn();
  const settled = whenSettled(work, 300);
  settled.ask();
  settled.stop();
  jest.advanceTimersByTime(1000);
  expect(work).not.toHaveBeenCalled();
  expect(removed).toHaveBeenCalled();
});
