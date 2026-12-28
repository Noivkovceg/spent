/** The last night of a period ends on the day after it: that day's things are read too. */
import {waitFor} from '@testing-library/react-native';
import {useBlocksReport} from '../../../../../src/features/calendar/hooks/useBlocksReport';
import {HOUR_MS} from '../../../../../src/domain/time';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {TODAY, at, calendarEnglish, seedCalendar} from '../../../../harness/calendarSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

beforeEach(() => {
  jest.useFakeTimers({now: at('12:00'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

it('counts a night whole on the day it began, with what was timed and paid after midnight', async () => {
  const {did, pay} = await seedCalendar();
  await did('Radio', '01:00', '02:00');
  await pay('Taxi', 90, `${TODAY}T00:30:00`);
  const thursday = {start: '2026-11-05', next: TODAY} as const;
  const {result} = await renderHookInApp(() => useBlocksReport(thursday));
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(result.current?.map(total => [total.title, total.ms / HOUR_MS, total.namedMs / HOUR_MS, total.spent])).toEqual(
    [
      ['Work', 8, 0, 0],
      ['Sleep', 8, 1, 90],
      ['Commute', 1, 0, 0],
      ['Lunch', 1, 0, 0],
    ],
  );
});
