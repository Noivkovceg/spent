/** A block of the week in words, one that runs past midnight too. */
import {useBlockTimes} from '../../../../../src/features/calendar/hooks/useBlockTimes';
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

it('says from when to when and how long; an end at or before the start is on the next day', async () => {
  const {timesOf, lengthOf, lastsOf} = (await renderHookInApp(() => useBlockTimes())).result.current;
  const work = {startMinute: 540, endMinute: 1050};
  const night = {startMinute: 1380, endMinute: 420};
  expect([timesOf(work), lengthOf(work), lastsOf(work)]).toEqual([
    '09:00 – 17:30',
    '8 h 30 min',
    'It lasts 8 h 30 min',
  ]);
  expect([timesOf(night), lengthOf(night), lastsOf(night)]).toEqual([
    '23:00 – 07:00',
    '8 h',
    'It lasts 8 h and ends the next day',
  ]);
  expect(lengthOf({startMinute: 0, endMinute: 0})).toBe('24 h');
});
