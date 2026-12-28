/** The days of a block in words: a name where there is one, else the days in the order the user's week runs. */
import {act} from '@testing-library/react-native';
import {useDaysText} from '../../../../../src/features/calendar/hooks/useDaysText';
import {EVERY_DAY, WEEKEND, WORK_DAYS, bitOf} from '../../../../../src/domain/weekdays';
import {weekStartPreference} from '../../../../../src/platform/weekStart';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {at, calendarEnglish} from '../../../../harness/calendarSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));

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
const FIRST = weekStartPreference.get();
afterEach(() => weekStartPreference.set(FIRST));

it('has a name for the usual ones and lists the others from the first day of the week', async () => {
  const some = bitOf(0) + bitOf(1) + bitOf(5);
  const read = async () => (await renderHookInApp(() => useDaysText())).result.current;
  weekStartPreference.set('monday');
  const fromMonday = await read();
  expect([EVERY_DAY, WORK_DAYS, WEEKEND].map(fromMonday)).toEqual(['Every day', 'Work days', 'Weekends']);
  expect(fromMonday(some)).toBe('Mon, Fri, Sun');
  await act(async () => weekStartPreference.set('sunday'));
  expect((await read())(some)).toBe('Sun, Mon, Fri');
});
