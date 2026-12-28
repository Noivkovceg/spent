/**
 * The Today screen's deep card while a timer runs (Spent, stage 1): it counts by itself, second by
 * second, and is read out in minutes, once. Its buttons are proved on the Today screen.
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
const onStop = jest.fn();
const show = (entries: TimeEntryData[], ...running: TimeEntryData[]) =>
  renderWithTheme(
    <TimerHero
      day="2026-11-06"
      label="Time today"
      entries={entries}
      running={running}
      onStart={jest.fn()}
      onMeanwhile={jest.fn()}
      onStop={onStop}
      onChange={jest.fn()}
    />,
  );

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

it('with two at once shows both, each with its own Stop, and offers no third', async () => {
  const work = entry('Work', at('09:00:00'), null);
  const call = entry('Call', at('11:50:00'), null);
  await show([work, call], call, work);
  expect(screen.getByText('10:00')).toBeTruthy();
  expect(screen.getByText('Today 3 h')).toBeTruthy(); // not 3 h 10 min: the call was during the work
  expect(screen.getByText('Also going: Work, since 09:00')).toBeTruthy();
  expect(screen.queryByRole('button', {name: 'Meanwhile'})).toBeNull();
  const [first, second] = screen.getAllByRole('button', {name: 'Stop'});
  await fireEvent.press(first!);
  await fireEvent.press(second!);
  expect(onStop.mock.calls).toEqual([[call], [work]]);
});
