/**
 * Ticking a day: one tap, said in the strip with its undo; a number and a long press open the day's
 * sheet; a failure is told. Real services on LokiJS, the app's own English.
 */
import '../../../../../src/i18n';
import {act, waitFor} from '@testing-library/react-native';
import {SheetManager} from 'react-native-actions-sheet';
import {useHabitTicking, type DaySaid} from '../../../../../src/features/habits/hooks/useHabitTicking';
import {database} from '../../../../../src/data/database/database';
import {createHabit, getHabitById, getHabitEntry} from '../../../../../src/data/services/habitService';
import type {HabitData} from '../../../../../src/domain/habits';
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

const DAY = '2026-11-06' as const;
let seed: AccountsSeed;
beforeEach(async () => {
  seed = await seedAccounts();
  mockOffer.mockClear();
  resetDialogs();
});
afterEach(() => jest.restoreAllMocks());
const make = async (over: Partial<HabitData> = {}): Promise<HabitData> => {
  const habit = await getHabitById(await createHabit(seed.userId, {title: 'Read', color: '', ...over}));
  if (!habit) {
    throw new Error('the habit just made is not there');
  }
  return habit;
};
const lastOffer = () => mockOffer.mock.calls.at(-1)?.[0];

it('a tap ticks, a second takes it back, and Undo puts back what was there', async () => {
  const habit = await make();
  const {result} = await renderHookInApp(useHabitTicking);
  await act(async () => result.current.tap(habit, DAY, undefined));
  await waitFor(() => expect(lastOffer()?.message).toBe('Read done'));
  const entry = await getHabitEntry(habit.id, DAY);
  expect(entry).toMatchObject({state: 'done'});
  await act(async () => result.current.tap(habit, DAY, entry ?? undefined));
  await waitFor(() => expect(lastOffer()?.message).toBe('Read not done after all'));
  expect(await getHabitEntry(habit.id, DAY)).toBeNull();
  await act(async () => lastOffer()?.undo());
  expect(await getHabitEntry(habit.id, DAY)).toMatchObject({state: 'done'});
});

it('a number is asked for in the day’s sheet, and all that can be said there is saved and said', async () => {
  const show = jest.spyOn(SheetManager, 'show').mockResolvedValue(undefined as never);
  const habit = await make({kind: 'number', unit: 'pages', target: 20});
  const {result} = await renderHookInApp(useHabitTicking);
  await act(async () => result.current.tap(habit, DAY, undefined));
  expect(show).toHaveBeenCalledWith('habit-day-sheet', {payload: expect.objectContaining({habit, day: DAY})});
  // The payload openDay built, as the sheet gets it.
  const {onSay} = (show.mock.calls[0]?.[1] as {payload: {onSay: (said: DaySaid) => void}}).payload;
  const messages: string[] = [];
  for (const said of [
    {state: 'done', value: 12, note: 'x'},
    {state: 'skipped', value: 0, note: ''},
    {state: 'missed', value: 0, note: ''},
    null,
  ] as const) {
    mockOffer.mockClear();
    await act(async () => onSay(said));
    await waitFor(() => expect(mockOffer).toHaveBeenCalled());
    messages.push(lastOffer()?.message ?? '');
  }
  expect(messages).toEqual(['Read: 12 pages', 'Read skipped', 'Read marked as missed', 'Read cleared']);
  expect(await getHabitEntry(habit.id, DAY)).toBeNull();
});

it('says so when a tick could not be saved, and offers no undo', async () => {
  const habit = await make();
  const {result} = await renderHookInApp(useHabitTicking);
  jest.spyOn(database, 'write').mockRejectedValueOnce(new Error('disk full'));
  await act(async () => result.current.tap(habit, DAY, undefined));
  await waitFor(() => expect(dialogsSaid().join()).toContain("This habit couldn't be saved"));
  expect(mockOffer).not.toHaveBeenCalled();
});
