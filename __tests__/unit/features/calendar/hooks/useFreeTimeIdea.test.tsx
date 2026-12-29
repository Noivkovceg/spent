/** When something small is suggested: free time today or tomorrow, with nothing running, and not while put away. */
import {act, waitFor} from '@testing-library/react-native';
import {useFreeTimeIdea} from '../../../../../src/features/calendar/hooks/useFreeTimeIdea';
import {ideaTitle} from '../../../../../src/features/calendar/hooks/useCalendarActions';
import {createHabit, getHabits, setHabitEntry} from '../../../../../src/data/services/habitService';
import {calendarDay, type CalendarRows} from '../../../../../src/domain/calendarDay';
import type {IsoDay} from '../../../../../src/domain/types';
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
  jest.useFakeTimers({now: at('19:07'), advanceTimers: true});
  setMockUses24HourClock(true);
  setMockTranslations(calendarEnglish());
});
afterEach(() => {
  jest.restoreAllMocks();
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const NOTHING: CalendarRows = {rules: [], blocks: [], entries: [], tasks: [], expenses: [], refunds: [], diary: []};
const TOMORROW: IsoDay = '2026-11-07';
const running = {
  id: 'e',
  userId: 'u',
  taskId: null,
  title: 'Film',
  categoryId: null,
  startAt: at('19:00'),
  endAt: null,
};

const seedHabit = async () => {
  const {userId} = await seedCalendar();
  await createHabit(userId, {title: 'Read', color: '#4588BB', takesMinutes: 30});
};
const ideaOf = async (day: IsoDay, rows = NOTHING, off = false) => {
  const picture = calendarDay(rows, day, Date.now());
  const {result} = await renderHookInApp(() => useFreeTimeIdea(picture, day, TODAY, at('19:07'), off));
  return result;
};
const settled = () => act(async () => jest.advanceTimersByTime(100));

it('offers a habit still open from the last quarter of an hour on, until it is ticked', async () => {
  await seedHabit();
  const result = await ideaOf(TODAY);
  await waitFor(() => expect(result.current && ideaTitle(result.current.idea)).toBe('Read'));
  expect(result.current).toMatchObject({at: at('19:00'), until: at('22:00')});
  await act(async () => {
    const [habit] = await getHabits(result.current?.idea.kind === 'habit' ? result.current.idea.habit.userId : '');
    await setHabitEntry(habit?.id ?? '', TODAY, {state: 'done', value: 1});
  });
  await waitFor(() => expect(result.current).toBeNull());
});

it('has one for tomorrow, and none for other days, while a timer runs, or once put away', async () => {
  await seedHabit();
  const tomorrow = await ideaOf(TOMORROW);
  await waitFor(() => expect(tomorrow.current).not.toBeNull());
  for (const [day, rows, off] of [
    ['2026-11-05', NOTHING, false],
    ['2026-11-08', NOTHING, false],
    [TODAY, {...NOTHING, entries: [running]}, false],
    [TODAY, NOTHING, true],
  ] as const) {
    const none = await ideaOf(day, rows, off);
    await settled();
    expect(none.current).toBeNull();
  }
});
