/** The habits as the lists show them: strength, what was said, what is left, for one day. Real services on LokiJS. */
import {act, waitFor} from '@testing-library/react-native';
import {useState} from 'react';
import {useHabits} from '../../../../../src/features/habits/hooks/useHabits';
import {createHabit, setHabitArchived, setHabitEntry} from '../../../../../src/data/services/habitService';
import {shiftIsoDay} from '../../../../../src/domain/dates';
import type {IsoDay} from '../../../../../src/domain/types';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

const TODAY = '2026-11-06';
let seed: AccountsSeed;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date(`${TODAY}T12:00:00`), advanceTimers: true});
  seed = await seedAccounts();
});
afterEach(() => jest.useRealTimers());

it('gives each habit its strength, its days and whether it is still to do, and follows a change', async () => {
  const read = await createHabit(seed.userId, {title: 'Read', color: ''});
  await createHabit(seed.userId, {title: 'Walk', color: ''});
  const old = await createHabit(seed.userId, {title: 'Old', color: ''});
  await setHabitArchived(old, true);
  for (let back = 1; back <= 13; back++) {
    await setHabitEntry(read, shiftIsoDay(TODAY, -back), {state: 'done', value: 1});
  }
  const {result} = await renderHookInApp(() => useHabits(TODAY));
  await waitFor(() => expect(result.current?.habits).toHaveLength(2));
  const [first, second] = result.current?.habits ?? [];
  // Loop's own: thirteen days kept make one that is done every day half strong.
  expect(first?.strength).toBeGreaterThan(0.45);
  expect(first).toMatchObject({habit: {title: 'Read'}, onDay: {due: true, left: true}});
  expect(first?.said.get('2026-11-05')).toMatchObject({state: 'done'});
  expect(second).toMatchObject({strength: 0, days: null});
  expect(result.current?.archived.map(({title}) => title)).toEqual(['Old']);

  await act(async () => {
    await setHabitEntry(read, TODAY, {state: 'done', value: 1});
  });
  await waitFor(() => expect(result.current?.habits[0]?.onDay.left).toBe(false));
});

it('shows nothing while another day is read, not the day before it', async () => {
  await createHabit(seed.userId, {title: 'Read', color: ''});
  const shown: Array<[string, string | undefined]> = [];
  const {result} = await renderHookInApp(() => {
    const [day, setDay] = useState<IsoDay>(TODAY);
    const list = useHabits(day);
    shown.push([day, list?.day]);
    return {list, setDay};
  });
  await waitFor(() => expect(result.current.list?.day).toBe(TODAY));
  await act(async () => result.current.setDay('2026-11-05'));
  await waitFor(() => expect(result.current.list?.day).toBe('2026-11-05'));
  expect(shown.filter(([asked, got]) => got !== undefined && got !== asked)).toEqual([]);
});
