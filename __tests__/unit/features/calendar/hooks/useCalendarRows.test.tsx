/** The rows of the days shown: read again after a change, and never those of other days. */
import {act, renderHook, waitFor} from '@testing-library/react-native';
import React from 'react';
import {Provider} from 'react-redux';
import {store} from '../../../../../src/store/store';
import type {IsoDay} from '../../../../../src/domain/types';
import {useCalendarRows} from '../../../../../src/features/calendar/hooks/useCalendarRows';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../../harness/mocks/localize';
import {setMockTranslations} from '../../../../harness/mocks/reactI18next';
import {TODAY, at, calendarEnglish, seedCalendar} from '../../../../harness/calendarSeed';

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

const wrapper = ({children}: {children: React.ReactNode}) => <Provider store={store}>{children}</Provider>;

it('reads the days asked for and one more on each side, so a step is there at once', async () => {
  const {did, userId, plan} = await seedCalendar();
  await did('Yesterday', '09:00', '10:00', '2026-11-05');
  await did('Long ago', '09:00', '10:00', '2026-11-03');
  const titles = () => result.current?.entries.map(entry => entry.title);
  /** What each draw of a day had to show. */
  const drawn: Array<{day: IsoDay; titles: string[] | null}> = [];
  const {result, rerender} = await renderHook(
    ({day}: {day: IsoDay}) => {
      const rows = useCalendarRows(day, day, 1);
      drawn.push({day, titles: rows && rows.entries.map(entry => entry.title)});
      return rows;
    },
    {wrapper, initialProps: {day: TODAY as IsoDay}},
  );
  await waitFor(() => expect(titles()).toEqual(['Yesterday']));
  expect(result.current?.rules).toHaveLength(4);

  await act(async () => {
    await did('Now', '10:00', '11:00');
    await plan(userId, {title: 'Dentist', plannedDay: TODAY});
  });
  await waitFor(() => expect(result.current?.tasks).toHaveLength(1));
  expect(titles()).toHaveLength(2);

  await rerender({day: '2026-11-05'});
  expect(titles()).toHaveLength(2); // still there from the read before
  await rerender({day: '2026-11-02'});
  await waitFor(() => expect(titles()).toEqual(['Long ago']));
  // Blank for a moment rather than the other days' figures under this day's name.
  expect(drawn.find(one => one.day === '2026-11-02')?.titles).toBeNull();
});
