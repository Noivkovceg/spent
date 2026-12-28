/**
 * The Time report's period (Spent, stage 1). The figures are domain/timeReport's; here: the user's own
 * first day of the week, never past the current period, and one period's figures never under another's
 * name while it is read.
 */
import {act, waitFor} from '@testing-library/react-native';
import {useTimeReport} from '../../../../../src/features/time/hooks/useTimeReport';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {weekStartPreference} from '../../../../../src/platform/weekStart';
import {HOUR_MS} from '../../../../../src/domain/time';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

let seed: AccountsSeed;
let weekStart: ReturnType<typeof weekStartPreference.get>;
beforeEach(async () => {
  jest.useFakeTimers({now: at('2026-11-06', '12:00'), advanceTimers: true}); // a Friday
  weekStart = weekStartPreference.get();
  seed = await seedAccounts();
  // Sunday 1 November: in this week when weeks start on Sunday, in the last one when they start on Monday.
  await createTimeEntry(seed.userId, {
    title: 'Walk',
    startAt: at('2026-11-01', '10:00'),
    endAt: at('2026-11-01', '11:00'),
  });
});
afterEach(() => {
  weekStartPreference.set(weekStart);
  jest.useRealTimers();
});

it("starts the week on the user's own day", async () => {
  weekStartPreference.set('sunday');
  const {result} = await renderHookInApp(() => useTimeReport());
  await waitFor(() => expect(result.current.report?.totalMs).toBe(HOUR_MS));
  await act(async () => weekStartPreference.set('monday'));
  expect(result.current.period.period).toEqual({start: '2026-11-02', next: '2026-11-09'});
  await waitFor(() => expect(result.current.report?.totalMs).toBe(0));
});

it("never shows one period's figures under another's name, and goes no later than now", async () => {
  weekStartPreference.set('monday');
  const shown: Array<[string, number | undefined]> = [];
  const {result} = await renderHookInApp(() => {
    const view = useTimeReport();
    shown.push([view.period.period.start, view.report?.totalMs]);
    return view;
  });
  await waitFor(() => expect(result.current.report?.totalMs).toBe(0));
  await act(async () => result.current.shift(1));
  expect(result.current.back).toBe(0);
  await act(async () => result.current.shift(-1));
  await waitFor(() => expect(result.current.report?.totalMs).toBe(HOUR_MS));
  // This week has no time and the last one an hour: each only ever stood under its own name.
  expect(shown.filter(([start, ms]) => ms !== undefined && ms !== (start === '2026-10-26' ? HOUR_MS : 0))).toEqual([]);
  // Another length starts again at the current period.
  await act(async () => result.current.chooseLength('month'));
  expect(result.current.back).toBe(0);
  expect(result.current.period.period).toEqual({start: '2026-11-01', next: '2026-12-01'});
});
