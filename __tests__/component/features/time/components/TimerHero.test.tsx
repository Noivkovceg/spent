/**
 * The Today screen's deep card (Spent, stage 1): every timer that runs, each counting by
 * itself, second by second, and read out in minutes, once; and what was just stopped, to go on with.
 */
import React from 'react';
import {act, fireEvent, screen} from '@testing-library/react-native';
import en from '../../../../../src/i18n/locales/en.json';
import {TimerHero} from '../../../../../src/features/time/components/TimerHero';
import type {TimeEntryData} from '../../../../../src/domain/time';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {renderWithTheme} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const at = (clock: string, day = '2026-11-06'): number => new Date(`${day}T${clock}`).getTime();
beforeEach(() => {
  jest.useFakeTimers({now: at('12:00:00')});
  setMockUses24HourClock(true);
  setMockTranslations(Object.fromEntries(Object.entries(en.time).map(([key, text]) => [`time.${key}`, text])));
});
afterEach(() => {
  resetLocalizeMock();
  setMockTranslations({});
  jest.useRealTimers();
});

const entry = (title: string, startAt: number, endAt: number | null): TimeEntryData => ({
  id: title || 'unnamed',
  userId: 'u1',
  taskId: null,
  title,
  categoryId: null,
  startAt,
  endAt,
});
const on = {onStart: jest.fn(), onStop: jest.fn(), onChange: jest.fn(), onGoOn: jest.fn()};
beforeEach(() => jest.clearAllMocks());
const show = (entries: TimeEntryData[], ...running: TimeEntryData[]) =>
  renderWithTheme(<TimerHero day="2026-11-06" label="Time today" entries={entries} running={running} {...on} />);

it("counts by the second beside the day's total, and is read out in minutes", async () => {
  const running = entry('Walk', at('11:55:53'), null);
  await show([entry('Lunch', at('10:00:00'), at('10:30:00')), running], running);
  expect(screen.getByText('4:07')).toBeTruthy();
  expect(screen.getByText('Today 34 min')).toBeTruthy();
  expect(screen.getByLabelText('Walk, Running since 11:55, 4 min')).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(3000));
  expect(screen.getByText('4:10')).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(60 * 60_000));
  expect(screen.getByText('1:04:10')).toBeTruthy();
});

it('one started before midnight gives the day only its own share', async () => {
  const running = entry('', at('23:00:00', '2026-11-05'), null);
  await show([running], running);
  expect(screen.getByText('13:00:00')).toBeTruthy();
  expect(screen.getByText('Today 12 h')).toBeTruthy();
  expect(screen.getByText('No name yet')).toBeTruthy();
});

/** Past the moment in which a second tap is taken for a slip. */
const wait = () => act(async () => jest.advanceTimersByTime(1000));

it('with several shows each in full: its own clock, its own Stop and its own page', async () => {
  const work = entry('Work', at('09:00:00'), null);
  const unnamed = entry('', at('11:00:00'), null);
  const call = entry('Call', at('11:50:00'), null);
  await show([work, unnamed, call], call, unnamed, work);
  expect(screen.getByText('3 timers running')).toBeTruthy();
  expect(screen.getAllByText(/^\d+:\d\d(:\d\d)?$/).map(node => node.props['children'])).toEqual([
    '10:00',
    '1:00:00',
    '3:00:00',
  ]);
  expect(screen.getByLabelText('No name yet, Running since 11:00, 1 h')).toBeTruthy();
  expect(screen.getByText('Today 3 h')).toBeTruthy(); // not 4 h 10 min: the others were during the work
  await fireEvent.press(screen.getByRole('button', {name: 'Stop Work'}));
  // The rows move up under the finger: a second tap at once is not for the one that came there.
  await fireEvent.press(screen.getByRole('button', {name: 'Stop Call'}));
  expect(on.onStop.mock.calls).toEqual([[work]]);
  await wait();
  await fireEvent.press(screen.getByRole('button', {name: 'Stop Call'}));
  expect(on.onStop.mock.calls).toEqual([[work], [call]]);
  await fireEvent.press(screen.getByRole('button', {name: 'Change Work'}));
  await fireEvent.press(screen.getByLabelText('Call, Running since 11:50, 10 min'));
  expect(on.onChange.mock.calls).toEqual([[work], [call]]);
  await wait();
  await fireEvent.press(screen.getByRole('button', {name: 'Start another timer'}));
  expect(on.onStart).toHaveBeenCalledTimes(1);
});

it('while one runs another can be started, and the first is stopped or changed by itself', async () => {
  const walk = entry('Walk', at('11:30:00'), null);
  await show([walk], walk);
  await fireEvent.press(screen.getByRole('button', {name: 'Start another timer'}));
  expect(on.onStart).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByRole('button', {name: 'common.change'}));
  expect(on.onChange).toHaveBeenCalledWith(walk);
  await wait();
  await fireEvent.press(screen.getByRole('button', {name: 'Stop'}));
  expect(on.onStop).toHaveBeenCalledWith(walk);
});

it('what was stopped a moment ago is offered to go on with, until a quarter of an hour has gone', async () => {
  const walk = entry('Walk', at('11:00:00'), at('11:55:00'));
  await show([entry('Tea', at('10:00:00'), at('10:10:00')), walk]);
  expect(screen.getByText('Walk, stopped at 11:55')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', {name: 'Continue Walk'}));
  expect(on.onGoOn).toHaveBeenCalledWith(walk);
  await act(async () => jest.advanceTimersByTime(11 * 60_000));
  expect(screen.queryByRole('button', {name: 'Continue Walk'})).toBeNull();
});

it('it is offered beside what still runs as well, but not once the same thing runs again', async () => {
  const call = entry('Call', at('11:20:00'), at('11:58:00'));
  const work = entry('Work', at('09:00:00'), null);
  await show([work, call], work);
  expect(screen.getByRole('button', {name: 'Continue Call'})).toBeTruthy();
  await screen.unmount();
  const again = entry('call', at('11:59:00'), null);
  await show([work, call, again], again, work);
  expect(screen.queryByRole('button', {name: 'Continue Call'})).toBeNull();
});
