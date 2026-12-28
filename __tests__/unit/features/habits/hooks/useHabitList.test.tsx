/** What the list changes itself: a ready habit taken, one brought back, the order. Real services on LokiJS. */
import '../../../../../src/i18n';
import {act} from '@testing-library/react-native';
import {useHabitList} from '../../../../../src/features/habits/hooks/useHabitList';
import {READY_HABITS} from '../../../../../src/features/habits/readyHabits';
import {database} from '../../../../../src/data/database/database';
import {createHabit, getHabitById, getHabits, setHabitArchived} from '../../../../../src/data/services/habitService';
import {seedAccounts, type AccountsSeed} from '../../../../harness/accountsSeed';
import {dialogsSaid, resetDialogs} from '../../../../harness/mocks/dialogs';
import {renderHookInApp} from '../../../../harness/render';

const mockOffer = jest.fn<void, [{message: string; undo: () => Promise<void>}]>();
jest.mock('../../../../../src/ui/context/UndoContext', () => ({
  ...jest.requireActual('../../../../../src/ui/context/UndoContext'),
  useUndo: () => ({offer: mockOffer}),
}));
jest.mock('../../../../../src/ui/context/DialogContext', () => ({
  ...jest.requireActual('../../../../../src/ui/context/DialogContext'),
  ...require('../../../../harness/mocks/dialogs').dialogContextMock(),
}));

let seed: AccountsSeed;
beforeEach(async () => {
  seed = await seedAccounts();
  mockOffer.mockClear();
  resetDialogs();
});
afterEach(() => jest.restoreAllMocks());

it('takes every ready habit as it is shown, and Undo takes it out again', async () => {
  const {result} = await renderHookInApp(useHabitList);
  for (const ready of READY_HABITS) {
    await act(async () => result.current.takeReady(ready));
  }
  const habits = await getHabits(seed.userId);
  expect(habits.map(({title}) => title)).toEqual([
    'Read',
    'Exercise',
    'Drink water',
    'Go for a walk',
    'In bed on time',
    'Tidy up',
  ]);
  expect(habits[2]).toMatchObject({kind: 'number', target: 8, unit: 'glasses', icon: 'droplet'});
  expect(mockOffer.mock.calls[2]?.[0].message).toBe('Drink water added');
  await act(async () => mockOffer.mock.calls[2]?.[0].undo());
  expect(await getHabits(seed.userId)).toHaveLength(5);
});

it('brings one back from the archive, and keeps a new order', async () => {
  const [a, b] = [
    await createHabit(seed.userId, {title: 'A', color: ''}),
    await createHabit(seed.userId, {title: 'B', color: ''}),
  ];
  await setHabitArchived(b, true);
  const {result} = await renderHookInApp(useHabitList);
  const archived = await getHabitById(b);
  await act(async () => (archived ? result.current.bringBack(archived) : undefined));
  expect(mockOffer.mock.calls[0]?.[0].message).toBe('B is back in the list');
  await act(async () => result.current.reorder([b, a]));
  expect((await getHabits(seed.userId)).map(({title}) => title)).toEqual(['B', 'A']);
  await act(async () => mockOffer.mock.calls[0]?.[0].undo());
  expect((await getHabits(seed.userId)).map(({title}) => title)).toEqual(['A']);
});

it('says so when any of it could not be saved', async () => {
  const id = await createHabit(seed.userId, {title: 'A', color: ''});
  const habit = await getHabitById(id);
  const {result} = await renderHookInApp(useHabitList);
  jest.spyOn(database, 'write').mockRejectedValue(new Error('disk full'));
  const [ready] = READY_HABITS;
  await act(async () => (ready ? result.current.takeReady(ready) : undefined));
  await act(async () => (habit ? result.current.bringBack(habit) : undefined));
  await act(async () => result.current.reorder([id]));
  expect(dialogsSaid()).toHaveLength(3);
  expect(mockOffer).not.toHaveBeenCalled();
});
