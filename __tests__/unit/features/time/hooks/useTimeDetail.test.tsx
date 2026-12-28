/** One activity over the last weeks: the week looked at, and a change of length starting again at now. */
import {act, waitFor} from '@testing-library/react-native';
import {useTimeDetail} from '../../../../../src/features/time/hooks/useTimeDetail';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {HOUR_MS} from '../../../../../src/domain/time';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
beforeEach(() => jest.useFakeTimers({now: at('2026-11-06', '12:00'), advanceTimers: true}));
afterEach(() => jest.useRealTimers());

it('opens on the period it was opened from; a tapped bar is another; months start at this one', async () => {
  const {userId} = await seedAccounts();
  const read = (day: string, hours: number) =>
    createTimeEntry(userId, {title: 'Reading', startAt: at(day, '08:00'), endAt: at(day, '08:00') + hours * HOUR_MS});
  await read('2026-10-28', 1);
  await read('2026-11-04', 2);
  const {result} = await renderHookInApp(() => useTimeDetail('activity', 'reading', {length: 'week', back: 1}));
  await waitFor(() => expect(result.current.shown).not.toBeNull());
  expect(result.current.shown?.current).toBe(false);
  expect(result.current.shown?.detail.sessions).toHaveLength(1);

  await act(async () => result.current.pick('1999-01-01'));
  // No such bar: the last one stays.
  expect(result.current.shown?.detail.sessions).toHaveLength(1);

  await act(async () => result.current.chooseLength('month'));
  await waitFor(() => expect(result.current.shown?.current).toBe(true));
  expect(result.current.back).toBe(0);
  expect(result.current.shown?.detail.sessions[0]?.startAt).toBe(at('2026-11-04', '08:00'));
});
