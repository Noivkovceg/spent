/** A small picture of a day in words; only tasks still to do are counted. */
import {openTasksOf, useDaySpoken} from '../../../../../src/features/calendar/hooks/useDaySpoken';
import {calendarDay} from '../../../../../src/domain/calendarDay';
import {getTasksPlanned, setTaskDone} from '../../../../../src/data/services/taskService';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {TODAY, at, calendarEnglish, seedCalendar} from '../../../../harness/calendarSeed';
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

it('says the time, the money and what is left to do', async () => {
  const {userId, plan} = await seedCalendar();
  await plan(userId, {title: 'Dentist', plannedDay: TODAY, startMinute: 600});
  await plan(userId, {title: 'Present', plannedDay: TODAY});
  await setTaskDone(await plan(userId, {title: 'Plants', plannedDay: TODAY}), true);
  const none = {rules: [], blocks: [], entries: [], expenses: [], refunds: []};
  const spoken = (await renderHookInApp(() => useDaySpoken())).result.current;
  const busy = calendarDay({...none, tasks: await getTasksPlanned(userId, TODAY, TODAY)}, TODAY, at('12:00'));
  expect(openTasksOf(busy)).toBe(2);
  expect(spoken(busy)).toBe('Friday, November 6, 0 min timed, ₹0 spent, 2 tasks to do');
  expect(spoken(calendarDay({...none, tasks: []}, TODAY, at('12:00')))).toBe(
    'Friday, November 6, 0 min timed, ₹0 spent',
  );
});
