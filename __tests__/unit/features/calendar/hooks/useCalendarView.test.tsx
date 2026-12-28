/** The days the calendar shows: steps over months, today followed over midnight, a day another page asks for. */
import {act} from '@testing-library/react-native';
import {DateTimePickerAndroid} from '@react-native-community/datetimepicker';
import {useCalendarView} from '../../../../../src/features/calendar/hooks/useCalendarView';
import {weekStartPreference} from '../../../../../src/platform/weekStart';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {TODAY, at, calendarEnglish} from '../../../../harness/calendarSeed';
import {renderHookInApp} from '../../../../harness/render';

const FIRST = weekStartPreference.get();
let mockParams: {day?: string} | undefined;
jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
  useRoute: () => ({params: mockParams}),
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
beforeEach(() => {
  mockParams = undefined;
  weekStartPreference.set('monday');
});
afterEach(() => weekStartPreference.set(FIRST));

const open = async () => {
  const view = await renderHookInApp(() => useCalendarView());
  return {
    ...view,
    now: () => view.result.current,
    step: (delta: -1 | 1) => act(async () => view.result.current.step(delta)),
  };
};

it('a step is a day, a week or a month, and stepping back to today is today again', async () => {
  const {now, step} = await open();
  await step(-1);
  expect(now()).toMatchObject({day: '2026-11-05', title: 'Yesterday', holdsToday: false});
  await step(1);
  expect(now()).toMatchObject({day: TODAY, title: 'Today', holdsToday: true});

  await act(async () => now().setSpan('week'));
  expect(now().period).toMatchObject({start: '2026-11-02', next: '2026-11-09'});
  await step(-1);
  expect(now().period.start).toBe('2026-10-26');

  await act(async () => now().goToday());
  await act(async () => now().setSpan('month'));
  await step(1);
  await step(1);
  // Another year says which.
  expect(now()).toMatchObject({title: 'Jan 2027', day: '2027-01-01'});
  await step(-1);
  await step(-1);
  // The month today is in opens at today, not at its first day.
  expect(now()).toMatchObject({title: 'November', day: TODAY});
});

it('a day asked for by another page is shown as a day, each time it is asked', async () => {
  const {now, rerender} = await open();
  await act(async () => now().setSpan('month'));
  mockParams = {day: '2026-10-14'};
  await rerender(undefined);
  expect(now()).toMatchObject({span: 'day', day: '2026-10-14'});
  await act(async () => now().goToday());
  mockParams = {day: '2026-10-14'};
  await rerender(undefined);
  expect(now().day).toBe('2026-10-14');
});

it('the phone’s own date dialog picks any day; Cancel changes nothing', async () => {
  const dialog = jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(() => undefined);
  const {now} = await open();
  const answer = async (type: 'set' | 'dismissed', date?: Date) => {
    await act(async () => now().pickDate());
    const {onChange} = dialog.mock.lastCall?.[0] ?? {};
    await act(async () => onChange?.({type, nativeEvent: {timestamp: 0, utcOffset: 0}}, date));
  };
  await answer('set', new Date(2025, 1, 28));
  expect(now().day).toBe('2025-02-28');
  await answer('dismissed');
  expect(now().day).toBe('2025-02-28');
  await answer('set', new Date(at('00:00')));
  expect(now().title).toBe('Today');
});
