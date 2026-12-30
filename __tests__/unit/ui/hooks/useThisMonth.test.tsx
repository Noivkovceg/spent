/** The way back to this month, on every page that shows one. */
import {useThisMonth} from '../../../../src/ui/hooks/useThisMonth';
import {renderHookInApp} from '../../../harness/render';

afterEach(() => jest.useRealTimers());

it('the month it is now is read at the press, not when the page was drawn', async () => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 31, 23, 59),
    doNotFake: ['setTimeout', 'setImmediate', 'queueMicrotask'],
  });
  const select = jest.fn();
  const {result} = await renderHookInApp(() => useThisMonth(select));
  jest.setSystemTime(new Date(2027, 0, 1, 0, 1));
  result.current();
  expect(select).toHaveBeenCalledWith(0, 2027);
});
