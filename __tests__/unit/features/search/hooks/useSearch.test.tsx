/** The words typed against what is stored, and what a word came to this month and the one before. */
import {act, waitFor} from '@testing-library/react-native';
import {useSearch} from '../../../../../src/features/search/hooks/useSearch';
import {createDiaryEntry} from '../../../../../src/data/services/diaryService';
import {createExpense} from '../../../../../src/data/services/expenseService';
import {seedAccounts} from '../../../../harness/accountsSeed';
import {renderHookInApp} from '../../../../harness/render';

jest.mock('react-i18next', () => require('../../../../harness/mocks/reactI18next'));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  ...require('../../../../harness/mocks/focusEffect'),
}));

beforeEach(() => jest.useFakeTimers({now: new Date('2026-11-06T12:00:00').getTime(), advanceTimers: true}));
afterEach(() => jest.useRealTimers());

it('finds by the category too, month by month, and hears of what is written meanwhile', async () => {
  const {userId, snacks} = await seedAccounts();
  const paid = (title: string, amount: number, day: string) =>
    createExpense(userId, title, amount, '', snacks, `${day}T10:00:00`);
  await paid('Crisps', 30, '2026-10-31');
  await paid('Crisps', 20, '2026-11-01');
  const {result} = await renderHookInApp(() => useSearch());
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.groups).toEqual([]);
  expect(result.current.often).toEqual(['Crisps']);

  await act(async () => result.current.setQuery('SNACK'));
  expect(result.current.groups).toMatchObject([
    {kind: 'expense', amount: 50, thisMonth: {amount: 20}, lastMonth: {amount: 30}},
  ]);
  await act(async () => {
    await paid('Nuts', 7, '2026-11-05');
  });
  await waitFor(() => expect(result.current.groups[0]?.thisMonth.amount).toBe(27));

  // The month by its name, and the diary with everything else.
  await act(async () => {
    await createDiaryEntry(userId, {day: '2026-10-12', body: 'Snack bar by the sea'});
  });
  await act(async () => result.current.setQuery('snack october'));
  await waitFor(() =>
    expect(result.current.groups.map(({kind, items}) => [kind, items.map(({day}) => day)])).toEqual([
      ['expense', ['2026-10-31']],
      ['diary', ['2026-10-12']],
    ]),
  );
});
