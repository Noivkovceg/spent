/** One figure over the last weeks: the one looked at, another on a tap, and a change of length. */
import {act, waitFor} from '@testing-library/react-native';
import '../../../../../src/i18n';
import {createTimeEntry} from '../../../../../src/data/services/timeService';
import {useFigure} from '../../../../../src/features/time/hooks/useFigure';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
beforeEach(() => jest.useFakeTimers({now: at('2026-11-06', '12:00'), advanceTimers: true}));
afterEach(() => jest.useRealTimers());

it('sets the week beside as many days of the one before, and knows how long ago a tapped one was', async () => {
  const {userId} = await seedAccounts();
  // The Saturday of last week is after this week's Friday, so it is no part of what came before.
  for (const day of ['2026-10-27', '2026-10-31', '2026-11-02', '2026-11-03']) {
    await createTimeEntry(userId, {title: 'Work', startAt: at(day, '08:00'), endAt: at(day, '09:00')});
  }
  const {result} = await renderHookInApp(() => useFigure('started', {length: 'week', back: 0}));
  await waitFor(() => expect(result.current.shown).not.toBeNull());
  expect(result.current.shown).toMatchObject({value: 2, before: 1, back: 0});
  await act(async () => result.current.pick('2026-10-25'));
  expect(result.current.shown).toMatchObject({value: 2, before: 0, back: 1});
  await act(async () => result.current.chooseLength('month'));
  await waitFor(() => expect(result.current.shown).toMatchObject({value: 2, before: 0, back: 0}));
  expect(result.current.shown?.bars).toHaveLength(6);
});
