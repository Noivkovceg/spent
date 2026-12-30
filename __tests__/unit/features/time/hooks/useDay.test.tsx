/**
 * One day for the Today screen (Spent, stage 1). The screen's own tests prove the lists; here: money
 * that came back is not spent, a task ticked off stays only for its day, and one day's figures never
 * stand under another's name.
 */
import {act, waitFor} from '@testing-library/react-native';
import {useState} from 'react';
import {useDay} from '../../../../../src/features/time/hooks/useDay';
import {createBlockRule} from '../../../../../src/data/services/blockService';
import {createTask, setTaskDone} from '../../../../../src/data/services/taskService';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {createRefund} from '../../../../../src/data/services/refundService';
import type {IsoDay} from '../../../../../src/domain/types';
import {EVERY_DAY} from '../../../../../src/domain/weekdays';
import * as services from '../../../../harness/services';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const TODAY = '2026-11-06';
const YESTERDAY = '2026-11-05';
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at(TODAY, '12:00'), advanceTimers: true});
  seed = await seedAccounts();
});
afterEach(() => jest.useRealTimers());

it('adds up what was paid during each entry, and takes what came back off the day', async () => {
  const lunch = await createTimeEntry(seed.userId, {
    title: 'Lunch',
    startAt: at(TODAY, '11:00'),
    endAt: at(TODAY, '11:30'),
  });
  const paid = (title: string, amount: number, clock: string) =>
    services.createExpense(seed.userId, title, amount, '', seed.snacks, `${TODAY}T${clock}:00`);
  await paid('Soup', 0.1, '11:10');
  await paid('Tea', 0.2, '11:20');
  const bus = await paid('Bus', 100, '09:00');
  await createRefund(bus, {amount: 40, date: `${TODAY}T11:45:00`, note: ''});
  const {result} = await renderHookInApp(() => useDay(TODAY));
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(result.current?.spent).toBe(60.3);
  expect([...(result.current?.spentDuring ?? [])]).toEqual([[lunch, 0.3]]);
});

it('keeps a task ticked off today, and not one from the days before', async () => {
  const id = async (title: string, doneAt?: number) => {
    const task = await createTask(seed.userId, {title});
    if (doneAt !== undefined) {
      await setTaskDone(task, true, doneAt);
    }
  };
  await id('Open');
  await id('Done today', at(TODAY, '09:00'));
  await id('Done yesterday', at(YESTERDAY, '21:00'));
  const {result} = await renderHookInApp(() => useDay(TODAY));
  await waitFor(() => expect(result.current?.tasks.map(task => task.title)).toEqual(['Open', 'Done today']));
});

it('shows nothing while another day is read, not the day before it', async () => {
  const shown: Array<[string, string | undefined]> = [];
  const {result} = await renderHookInApp(() => {
    const [day, setDay] = useState<IsoDay>(TODAY);
    const data = useDay(day);
    shown.push([day, data?.day]);
    return {data, setDay};
  });
  await waitFor(() => expect(result.current.data?.day).toBe(TODAY));
  const LONG_AGO = '2026-10-20';
  await act(async () => result.current.setDay(LONG_AGO));
  await waitFor(() => expect(result.current.data?.day).toBe(LONG_AGO));
  expect(shown).toContainEqual([LONG_AGO, undefined]);
  expect(shown.filter(([asked, got]) => got !== undefined && got !== asked)).toEqual([]);
});

it('has the day beside it ready, so that a swipe to it shows it at once', async () => {
  await createTimeEntry(seed.userId, {title: 'Tea', startAt: at(YESTERDAY, '09:00'), endAt: at(YESTERDAY, '09:10')});
  const {result} = await renderHookInApp(() => {
    const [day, setDay] = useState<IsoDay>(TODAY);
    return {data: useDay(day), setDay};
  });
  await waitFor(() => expect(result.current.data?.day).toBe(TODAY));
  await act(() => jest.advanceTimersByTimeAsync(200));
  const {setDay} = result.current;
  await act(() => setDay(YESTERDAY));
  expect(result.current.data?.entries.map(({title}) => title)).toEqual(['Tea']);
});

it("holds the day's time blocks, the night before it included", async () => {
  await createBlockRule(
    seed.userId,
    {title: 'Sleep', categoryId: null, color: '#112233', days: EVERY_DAY, startMinute: 23 * 60, endMinute: 7 * 60},
    '2026-11-01',
  );
  const {result} = await renderHookInApp(() => useDay(TODAY));
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(result.current?.blocks.map(({start, end}) => [Math.max(start, at(TODAY, '00:00')), end])[0]).toEqual([
    at(TODAY, '00:00'),
    at(TODAY, '07:00'),
  ]);
});
