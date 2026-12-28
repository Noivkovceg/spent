/** A length of time in words (Spent, stage 1), in the app's own English. */
import {renderHook} from '@testing-library/react-native';
import en from '../../../../src/i18n/locales/en.json';
import {useFormatDuration} from '../../../../src/ui/hooks/useFormatDuration';
import {HOUR_MS, MINUTE_MS} from '../../../../src/domain/time';
import {setMockTranslations} from '../../../harness/mocks/reactI18next';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));

beforeEach(() =>
  setMockTranslations(Object.fromEntries(Object.entries(en.time).map(([key, text]) => [`time.${key}`, text]))),
);
afterEach(() => setMockTranslations({}));

it.each([
  [0, '0 min'],
  [20_000, 'under 1 min'],
  [45 * MINUTE_MS, '45 min'],
  [2 * HOUR_MS, '2 h'],
  [3 * HOUR_MS + 20 * MINUTE_MS, '3 h 20 min'],
  // Rounded to the minute, never "1 h 60 min".
  [2 * HOUR_MS - 10_000, '2 h'],
])('%d ms is "%s"', async (ms, words) => {
  const {result} = await renderHook(() => useFormatDuration());
  expect(result.current(ms)).toBe(words);
});
