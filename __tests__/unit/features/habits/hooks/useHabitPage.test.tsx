/** One habit with everything its page draws. Real services on LokiJS. */
import {act, waitFor} from '@testing-library/react-native';
import {useHabitPage, type HabitPage} from '../../../../../src/features/habits/hooks/useHabitPage';
import {createHabit, deleteHabit, setHabitEntry} from '../../../../../src/data/services/habitService';
import {database} from '../../../../../src/data/database/database';
import {shiftIsoDay} from '../../../../../src/domain/dates';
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
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const pageOf = (state: ReturnType<typeof useHabitPage>): HabitPage | null =>
  state.status === 'ready' ? state.record : null;

it('adds up its days: strength now and a month ago, runs, totals, notes; and follows a change', async () => {
  const id = await createHabit(seed.userId, {title: 'Pages', color: '', kind: 'number', target: 10});
  for (let back = 1; back <= 40; back++) {
    if (back !== 20) {
      await setHabitEntry(id, shiftIsoDay(TODAY, -back), {state: 'done', value: 10, note: back % 15 === 0 ? 'x' : ''});
    }
  }
  const {result} = await renderHookInApp(() => useHabitPage(id));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  const page = pageOf(result.current);
  expect(page).toMatchObject({timesDone: 39, amount: 390, current: {length: 19}});
  expect(page?.best.map(({length}) => length)).toEqual([20, 19]);
  expect(page?.strengthBefore).toBeLessThan(page?.strength ?? 0);
  // The latest first.
  expect(page?.notes.map(({day}) => day)).toEqual([shiftIsoDay(TODAY, -15), shiftIsoDay(TODAY, -30)]);
  await act(async () => {
    await setHabitEntry(id, TODAY, {state: 'done', value: 5});
  });
  await waitFor(() => expect(pageOf(result.current)?.amount).toBe(395));
});

it('a habit nothing was said of has no figures yet', async () => {
  const id = await createHabit(seed.userId, {title: 'New', color: ''});
  const {result} = await renderHookInApp(() => useHabitPage(id));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(pageOf(result.current)).toMatchObject({
    days: null,
    strength: 0,
    strengthBefore: null,
    best: [],
    current: null,
  });
});

it('says that it is gone, and that it could not be read', async () => {
  const id = await createHabit(seed.userId, {title: 'New', color: ''});
  const {result} = await renderHookInApp(() => useHabitPage(id));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  await act(async () => {
    await deleteHabit(id);
  });
  await waitFor(() => expect(result.current.status).toBe('missing'));
  jest.spyOn(database, 'get').mockImplementation(() => {
    throw new Error('unreadable');
  });
  const failed = await renderHookInApp(() => useHabitPage(id));
  await waitFor(() => expect(failed.result.current.status).toBe('failed'));
});
