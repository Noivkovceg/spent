/**
 * The category of a task or a stretch of time (Spent, stage 1): suggested by the words, taken over by a
 * tap, and never changed by merely opening something saved. The lookup itself is timeService's.
 */
import {act, renderHook, waitFor} from '@testing-library/react-native';
import React from 'react';
import {Provider} from 'react-redux';
import {store} from '../../../../src/store/store';
import {fetchCategories} from '../../../../src/store/slices/categoryDataSlice';
import {useCategoryChoice} from '../../../../src/ui/hooks/useCategoryChoice';
import {createTimeEntry} from '../../../../src/data/services/timeService';
import {createCategory, softDeleteCategoryById} from '../../../harness/services';
import {seedAccounts, type AccountsSeed} from '../../../harness/accountsSeed';

// The money's own history is read with SQL, which the in-memory database cannot run: no expense had these words.
jest.mock('../../../../src/data/services/expenseService', () => ({
  ...jest.requireActual('../../../../src/data/services/expenseService'),
  findCategoryIdForTitle: async () => null,
}));

let seed: AccountsSeed;
let walking: string;
beforeEach(async () => {
  seed = await seedAccounts();
  walking = await createCategory('Walking', seed.userId, 'car', '#222222', 'expense');
  await store.dispatch(fetchCategories());
  const startAt = Date.now() - 60_000;
  await createTimeEntry(seed.userId, {title: 'Lunch', categoryId: seed.snacks, startAt, endAt: startAt + 1000});
});

const Wrapper = ({children}: {children: React.ReactNode}) => <Provider store={store}>{children}</Provider>;
const open = (title: string, opening: string | null = null, chosenAlready = false) =>
  renderHook((props: {title: string}) => useCategoryChoice(props.title, opening, chosenAlready), {
    wrapper: Wrapper,
    initialProps: {title},
  });
/** Past the pause in typing after which the words are looked up. */
const pause = () => act(() => new Promise<void>(resolve => setTimeout(resolve, 600)));

it('follows the words until a chip is tapped; the tap stays whatever is typed next', async () => {
  const {result, rerender} = await open('');
  await rerender({title: 'Lunch'});
  await waitFor(() => expect(result.current).toMatchObject({categoryId: seed.snacks, fromHistory: true}));
  await rerender({title: 'Something new'});
  await pause();
  expect(result.current).toMatchObject({categoryId: null, fromHistory: false});
  await act(async () => result.current.toggle(result.current.categories.find(one => one.id === walking)!));
  await rerender({title: 'Lunch'});
  await pause();
  expect(result.current).toMatchObject({categoryId: walking, fromHistory: false});
  // A second tap on the same chip takes it off again.
  await act(async () => result.current.toggle(result.current.categories.find(one => one.id === walking)!));
  expect(result.current.categoryId).toBeNull();
});

it('back at the words it opened with, it is back at the category it opened with', async () => {
  const {result, rerender} = await open('Break');
  await rerender({title: 'Lunch'});
  await waitFor(() => expect(result.current.categoryId).toBe(seed.snacks));
  await rerender({title: 'Break'});
  await pause();
  expect(result.current).toMatchObject({categoryId: null, fromHistory: false});
});

it('offers the ones used lately first, and an archived one only where it is already chosen', async () => {
  const {result} = await open('');
  await waitFor(() => expect(result.current.categories.map(one => one.name)).toEqual(['Snacks', 'Walking']));
  await softDeleteCategoryById(walking);
  await act(async () => {
    await store.dispatch(fetchCategories());
  });
  expect(result.current.categories.map(one => one.name)).toEqual(['Snacks']);
  const kept = await open('Stroll', walking, true);
  await waitFor(() => expect(kept.result.current.selected?.name).toBe('Walking'));
  expect(kept.result.current.categories.map(one => one.name)).toEqual(['Snacks', 'Walking']);
});
