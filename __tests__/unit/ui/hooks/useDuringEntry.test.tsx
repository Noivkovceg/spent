/**
 * The expense form's "During" row (Spent, stage 1): what the user was doing when they paid. It takes
 * the timer going on at the expense's time, shows only on a day with time to pick from, and can be
 * changed or cleared. `chosen` is what the save passes on: undefined leaves it to the service.
 */
import {act, renderHook, waitFor} from '@testing-library/react-native';
import React from 'react';
import {Provider} from 'react-redux';
import {SheetManager} from 'react-native-actions-sheet';
import {store} from '../../../../src/store/store';
import {useDuringEntry} from '../../../../src/ui/hooks/useDuringEntry';
import {createTimeEntry, startTimer} from '../../../../src/data/services/timeService';
import {seedAccounts, type AccountsSeed} from '../../../harness/accountsSeed';

jest.mock('react-i18next', () => require('../../../harness/mocks/reactI18next'));

const TODAY = '2026-11-06';
const YESTERDAY = '2026-11-05';
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

interface Picker {
  payload: {entries: Array<{id: string}>; selectedId: string | null; onSelect: (id: string | null) => void};
}
let show: jest.SpyInstance;
let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: at(TODAY, '12:00'), advanceTimers: true});
  show = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined);
  seed = await seedAccounts();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const Wrapper = ({children}: {children: React.ReactNode}) => <Provider store={store}>{children}</Provider>;
interface Form {
  editing?: {id: string; date: string; timeEntryId?: string | null};
  date: string;
  timeSaid?: boolean;
}
const form = async (initialProps: Form) => {
  const hook = await renderHook((props: Form) => useDuringEntry(props.editing, props.date, props.timeSaid), {
    wrapper: Wrapper,
    initialProps,
  });
  // Past the reads of the day's time and of the expense's own entry.
  await act(() => new Promise<void>(resolve => setTimeout(resolve, 20)));
  return hook;
};
const did = (title: string, from: string, to: string, day = TODAY) =>
  createTimeEntry(seed.userId, {title, startAt: at(day, from), endAt: at(day, to)});
/** Opens the picker and picks in it; gives back what it was opened with. */
const pickIn = async (row: {current: {pick: () => void}}, id: string | null) => {
  await act(async () => row.current.pick());
  const {payload} = show.mock.calls.at(-1)?.[1] as Picker; // the picker's own payload
  await act(async () => payload.onSelect(id));
  return payload;
};

it('is not there on a day with no time to pick from', async () => {
  await did('Cooking', '18:00', '19:00', YESTERDAY);
  const {result} = await form({date: `${TODAY}T12:00:00`});
  expect(result.current).toMatchObject({shown: false, chosen: undefined});
});

it('a new expense takes the timer going on at its time, and nothing once that was over', async () => {
  await did('Walk', '09:00', '10:00');
  await startTimer(seed.userId, {title: 'Lunch'}, {startAt: at(TODAY, '11:30')});
  const {result, rerender} = await form({date: `${TODAY}T12:00:00`});
  expect(result.current).toMatchObject({shown: true, value: 'Lunch', chosen: undefined});
  await rerender({date: `${TODAY}T09:30:00`});
  expect(result.current).toMatchObject({value: 'Walk', chosen: undefined});
  await rerender({date: `${TODAY}T10:30:00`});
  expect(result.current).toMatchObject({shown: true, value: 'time.duringNothing', chosen: undefined});
});

it('one written down for a day gone by starts with nothing, and offers that day', async () => {
  const cooking = await did('Cooking', '18:00', '19:00', YESTERDAY);
  await startTimer(seed.userId, {title: 'Lunch'}, {startAt: at(TODAY, '11:30')});
  const {result} = await form({date: `${YESTERDAY}T18:30:00`});
  expect(result.current).toMatchObject({shown: true, value: 'time.duringNothing', chosen: undefined});
  const offered = await pickIn(result, cooking);
  expect(offered.entries.map(entry => entry.id)).toEqual([cooking]);
  expect(result.current).toMatchObject({value: 'Cooking', chosen: cooking});
});

it('can be changed and cleared; a change of day forgets the pick', async () => {
  const unnamed = await did('', '09:00', '10:00');
  const lunch = await startTimer(seed.userId, {title: 'Lunch'}, {startAt: at(TODAY, '11:30')});
  const {result, rerender} = await form({date: `${TODAY}T12:00:00`});
  expect((await pickIn(result, unnamed)).selectedId).toBe(lunch);
  expect(result.current).toMatchObject({value: 'time.noName', chosen: unnamed});
  expect((await pickIn(result, null)).selectedId).toBe(unnamed);
  expect(result.current).toMatchObject({shown: true, value: 'time.duringNothing', chosen: null});
  await rerender({date: `${YESTERDAY}T12:00:00`});
  await waitFor(() => expect(result.current).toMatchObject({shown: false, chosen: undefined}));
});

it('an edited expense shows the time it has, and lets go of it when moved to another day', async () => {
  const walk = await did('Walk', '09:00', '10:00');
  await startTimer(seed.userId, {title: 'Lunch'}, {startAt: at(TODAY, '11:30')});
  const editing = {id: 'e1', date: `${TODAY}T12:00:00`, timeEntryId: walk};
  const {result, rerender} = await form({editing, date: editing.date});
  // Its own, not the timer going on at its time.
  expect(result.current).toMatchObject({shown: true, value: 'Walk', chosen: undefined});
  await rerender({editing, date: `${YESTERDAY}T12:00:00`});
  await waitFor(() => expect(result.current).toMatchObject({shown: false, chosen: null}));
  await rerender({editing, date: editing.date});
  await waitFor(() => expect(result.current).toMatchObject({shown: true, value: 'Walk', chosen: undefined}));
});

it('on a day gone by the time of now says nothing, and a time picked by hand says what was going on', async () => {
  await did('Cooking', '11:00', '13:00', YESTERDAY);
  const {result, rerender} = await form({date: `${YESTERDAY}T12:00:00`});
  expect(result.current).toMatchObject({shown: true, value: 'time.duringNothing'});
  await rerender({date: `${YESTERDAY}T12:00:00`, timeSaid: true});
  expect(result.current).toMatchObject({value: 'Cooking'});
});
