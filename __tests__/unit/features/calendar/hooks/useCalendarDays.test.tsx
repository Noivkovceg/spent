/** The days of a week added up; a running timer keeps them moving. */
import {act} from '@testing-library/react-native';
import {useCalendarDays} from '../../../../../src/features/calendar/hooks/useCalendarDays';
import type {CalendarRows} from '../../../../../src/domain/calendarDay';
import {HOUR_MS, MINUTE_MS} from '../../../../../src/domain/time';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {TODAY, at, calendarEnglish} from '../../../../harness/calendarSeed';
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

const WEEK = {start: '2026-11-01', next: '2026-11-08'} as const;
const entry = (startAt: number, endAt: number | null) => ({
  id: String(startAt),
  userId: 'u1',
  taskId: null,
  title: 'Walk',
  categoryId: null,
  startAt,
  endAt,
});

it('has every day, the time and the money together, and counts a timer on', async () => {
  const paid = (id: string, amount: number, date: string) => ({id, title: id, amount, date});
  const rows: CalendarRows = {
    rules: [],
    blocks: [],
    tasks: [],
    entries: [entry(at('09:00', '2026-11-04'), at('10:00', '2026-11-04')), entry(at('11:30'), null)],
    expenses: [paid('a', 0.1, '2026-11-02'), paid('b', 0.2, `${TODAY}T10:00:00`), paid('out', 9, '2026-11-09')],
    refunds: [],
    diary: [],
  };
  const {result} = await renderHookInApp(() => useCalendarDays(rows, WEEK, TODAY));
  expect(result.current?.days.map(day => day.day.slice(8))).toEqual(['01', '02', '03', '04', '05', '06', '07']);
  expect(result.current?.spent).toBe(0.3);
  const before = result.current?.timedMs ?? 0;
  expect(Math.round(before / MINUTE_MS)).toBe(90);
  await act(async () => jest.advanceTimersByTime(HOUR_MS));
  expect(Math.round((result.current?.timedMs ?? 0) / MINUTE_MS)).toBe(150);
});

it('is nothing until the rows are read', async () => {
  const {result} = await renderHookInApp(() => useCalendarDays(null, WEEK, TODAY));
  expect(result.current).toBeNull();
});
