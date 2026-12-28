/**
 * Last week on Today (Spent): its figures are those of the pages it speaks for, worked out by the same
 * functions from the same rows; it comes with the first two days of the user's own week, and once put
 * away it stays away for that week. Real LokiJS database, invented weeks.
 */
import {act} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {useWeekLookBack} from '../../../../../src/features/review/hooks/useWeekLookBack';
import {useTimeReport} from '../../../../../src/features/time/hooks/useTimeReport';
import {getAllExpensesByMonth} from '../../../../../src/data/services/expenseService';
import {createHabit, getEntriesOfHabit, getHabits, setHabitEntry} from '../../../../../src/data/services/habitService';
import {createRefund, getRefundRowsByMonth} from '../../../../../src/data/services/refundService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {habitDays} from '../../../../../src/domain/habitDays';
import {habitHistory} from '../../../../../src/domain/habitHistory';
import {spendingOf} from '../../../../../src/domain/periodMath';
import type {IsoDay} from '../../../../../src/domain/types';
import {weekLookBackHiddenPreference} from '../../../../../src/platform/weekLookBack';
import {weekStartPreference} from '../../../../../src/platform/weekStart';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';
import {createExpense} from '../../../../harness/services';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const settle = () => act(() => jest.advanceTimersByTimeAsync(300));
/** Monday to Sunday, looked back on from Monday the 16th. */
const LAST = {start: '2026-11-09', next: '2026-11-16'} as const;
const BEFORE = {start: '2026-11-02', next: '2026-11-09'} as const;
const LAST_WEEK: {week: IsoDay} = {week: '2026-11-09'};

let seed: AccountsSeed;
let weekStart: ReturnType<typeof weekStartPreference.get>;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-16', '09:00'), advanceTimers: true});
  weekStart = weekStartPreference.get();
  weekStartPreference.set('monday');
  weekLookBackHiddenPreference.set(null);
  seed = await seedAccounts();
});
afterEach(() => {
  weekStartPreference.set(weekStart);
  weekLookBackHiddenPreference.set(null);
  jest.useRealTimers();
});

const pay = (amount: number, date: string) => createExpense(seed.userId, 'Lunch', amount, '', seed.snacks, date);
const did = (title: string, from: [string, string], to: [string, string]) =>
  createTimeEntry(seed.userId, {title, startAt: at(...from), endAt: at(...to)});
/** What the hook gives on a day, opened anew. */
const on = async (day: string) => {
  jest.setSystemTime(at(day, '09:00'));
  const {result, unmount} = await renderHookInApp(useWeekLookBack);
  await settle();
  const {found, start} = result.current;
  await unmount();
  return found === null ? null : start;
};

it('says the same as Stats and the habits’ own pages, at the edges of the week too', async () => {
  // Over midnight at both ends of the week, and two things at once in it.
  await did('Night shift', ['2026-11-08', '22:00'], ['2026-11-09', '02:00']);
  await did('Night shift', ['2026-11-15', '23:00'], ['2026-11-16', '03:00']);
  await did('Study', ['2026-11-11', '10:00'], ['2026-11-11', '12:00']);
  await did('Call', ['2026-11-11', '11:30'], ['2026-11-11', '12:30']);
  const shoes = await pay(60.4, '2026-11-08T23:59:00');
  await pay(20.2, '2026-11-09');
  await pay(10.1, '2026-11-15T23:59:00');
  await pay(5, '2026-11-16T00:00:00');
  await createRefund(shoes, {amount: 12.3, date: '2026-11-12', note: ''});
  const read = await createHabit(seed.userId, {title: 'Read', color: '#112233'});
  const run = await createHabit(seed.userId, {
    title: 'Run',
    color: '#112233',
    kind: 'number',
    unit: 'km',
    target: 10,
    perDays: 7,
  });
  for (const day of ['2026-11-01', '2026-11-08', '2026-11-09', '2026-11-12', '2026-11-15', '2026-11-16'] as const) {
    await setHabitEntry(read, day, {state: 'done', value: 0});
  }
  // Ten in seven days is reached on the 2nd only with what was run in the week before both.
  for (const [day, value] of [
    ['2026-10-30', 8],
    ['2026-11-02', 3],
    ['2026-11-10', 11],
  ] as const) {
    await setHabitEntry(run, day, {state: 'done', value});
  }

  const {result} = await renderHookInApp(useWeekLookBack);
  await settle();
  const {found} = result.current;

  const stats = await renderHookInApp(() => useTimeReport(LAST_WEEK));
  await settle();
  const {report} = stats.result.current;
  expect(found?.ms).toEqual({value: report?.totalMs, change: report?.changeMs});
  expect(found?.ms).toEqual({value: 5.5 * 3_600_000, change: 3.5 * 3_600_000});

  const spentIn = async (period: typeof LAST | typeof BEFORE) =>
    spendingOf(await getAllExpensesByMonth(seed.userId, period), await getRefundRowsByMonth(seed.userId, period)).spent;
  expect(found?.spent?.value).toBe(await spentIn(LAST));
  expect(found?.spent).toEqual({value: 18, change: -42.4});
  expect(await spentIn(BEFORE)).toBe(60.4);

  const bars = await Promise.all(
    (await getHabits(seed.userId)).map(async habit => {
      const days = habitDays(habit, await getEntriesOfHabit(habit.id), '2026-11-16');
      return days && habitHistory(days, false, 'week', '2026-11-16', {weekOffset: 1, monthStartDay: 1}).at(-2);
    }),
  );
  expect(bars.map(bar => [bar?.figure, bar?.before])).toEqual(
    expect.arrayContaining([
      [3, 1],
      [1, 1],
    ]),
  );
  expect(found?.kept).toEqual({value: 4, change: 2});
});

it('comes with the first two days of the user’s own week', async () => {
  await pay(10, '2026-11-10T12:00:00');
  await pay(10, '2026-11-15T12:00:00');
  expect(await on('2026-11-15')).toBeNull(); // the week itself is not over
  expect(await on('2026-11-16')).toBe('2026-11-09');
  expect(await on('2026-11-17')).toBe('2026-11-09');
  expect(await on('2026-11-18')).toBeNull();
  weekStartPreference.set('sunday');
  expect(await on('2026-11-15')).toBe('2026-11-08');
  expect(await on('2026-11-17')).toBeNull();
});

it('once put away it stays away for that week, and comes again with the next', async () => {
  await pay(10, '2026-11-10T12:00:00');
  await pay(10, '2026-11-16T08:00:00');
  const {result, unmount} = await renderHookInApp(useWeekLookBack);
  await settle();
  expect(result.current.found).not.toBeNull();
  await act(async () => result.current.hide());
  await settle();
  expect(result.current.found).toBeNull();
  await unmount();
  expect(await on('2026-11-17')).toBeNull();
  // Also when "Week starts on" is changed the next day.
  weekStartPreference.set('sunday');
  expect(await on('2026-11-16')).toBeNull();
  weekStartPreference.set('monday');
  expect(await on('2026-11-23')).toBe('2026-11-16');
});

it('follows what is added while it is on the page', async () => {
  const {result} = await renderHookInApp(useWeekLookBack);
  await settle();
  expect(result.current.found).toBeNull();
  await act(async () => {
    await pay(10, '2026-11-10T12:00:00');
  });
  await settle();
  expect(result.current.found?.spent).toEqual({value: 10, change: null});
});
