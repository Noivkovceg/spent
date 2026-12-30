/** How a part of the week is said. */
import {renderHook} from '@testing-library/react-native';
import '../../../../src/i18n';
import {useWhenWords} from '../../../../src/ui/hooks/useWhenWords';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../harness/mocks/localize';

afterEach(resetLocalizeMock);

it('names a weekday, an hour, or both; the last hour ends at midnight', async () => {
  setMockUses24HourClock(true);
  const {result} = await renderHook(() => useWhenWords());
  expect(result.current({weekday: 1, hour: null})).toBe('Every Monday');
  expect(result.current({weekday: null, hour: 17})).toBe('17:00 – 18:00');
  expect(result.current({weekday: 0, hour: 23})).toBe('Every Sunday, 23:00 – 00:00');
});
