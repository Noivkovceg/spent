/**
 * What the home-screen habits are told (Spent, stage 3): one JSON snapshot after every change to the
 * habits, the language or the accent, for today and the days after it. Real schema and services on the
 * LokiJS harness, the app's real English; only the native module is mocked. The widget reads these very
 * names (android habits/HabitState.kt).
 */
import {AppState, type AppStateStatus} from 'react-native';
import {i18n} from '../../../../src/i18n';
import {startHabitWidget} from '../../../../src/features/widgets/habitPublish';
import {createHabit, deleteHabit, getEntriesOfHabit, setHabitEntry} from '../../../../src/data/services/habitService';
import {accentPreference} from '../../../../src/ui/accentPreference';
import {ACCENTS, ACCENT_NAMES} from '../../../../src/ui/accents';
import {seedAccounts, type AccountsSeed} from '../../../harness/accountsSeed';
import * as services from '../../../harness/services';

const mockWritten: string[] = [];
/** The presses not saved yet, as the phone keeps them. */
let mockQueue: Array<{id: string}> = [];
let mockModule: object | null = null;
const mockNative = {
  writeSnapshot: (json: string) => mockWritten.push(json),
  readActions: () => JSON.stringify(mockQueue),
  removeActions: (ids: string[]) => {
    mockQueue = mockQueue.filter(press => !ids.includes(press.id));
  },
};
jest.mock('../../../../src/native/specs/NativeHabitWidget', () => ({
  __esModule: true,
  get default() {
    return mockModule; // read at each call, so a suite can take the module away
  },
}));

interface Snapshot {
  days: Array<{day: string; habits: Array<{id: string; title: string; done: boolean; over: boolean; number: string}>}>;
  light: object;
  dark: object;
  all: Array<{id: string; title: string; number: boolean}>;
  before: Array<{day: string; marks: Record<string, string>}>;
  letters: string[];
  words: Record<string, string> & {left: string[]};
}
const last = (): Snapshot => JSON.parse(mockWritten.at(-1) ?? 'null') as Snapshot; // the publisher's own JSON

const TODAY = '2026-11-06' as const;
let seed: AccountsSeed;
let stop: () => void = () => undefined;
let appIs: (state: AppStateStatus) => void = () => undefined;
let shadeClosed: () => void = () => undefined;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date(`${TODAY}T12:00:00`), advanceTimers: true});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
    if (type === 'focus') {
      shadeClosed = () => listener('active');
      return {remove: () => (shadeClosed = () => undefined)};
    }
    appIs = listener;
    return {remove: () => (appIs = () => undefined)};
  });
  mockModule = mockNative;
  mockQueue = [];
  seed = await seedAccounts();
  mockWritten.length = 0;
});
afterEach(async () => {
  stop();
  accentPreference.set(ACCENT_NAMES[0]);
  await i18n.changeLanguage('en');
  jest.restoreAllMocks();
  jest.useRealTimers();
});
/** Past the wait that gathers a burst of changes, and the reads after it. */
const settle = async () => {
  await jest.advanceTimersByTimeAsync(1100);
  await jest.advanceTimersByTimeAsync(50);
};
const begin = async () => {
  stop = startHabitWidget();
  await settle();
};
const make = (title: string, over: Partial<Parameters<typeof createHabit>[1]> = {}) =>
  createHabit(seed.userId, {title, color: '#4588BB', ...over});

it('tells today’s habits and the next days’, how each stands, and how many are left', async () => {
  const read = await make('Read');
  const water = await make('Water', {kind: 'number', target: 8});
  const coffee = await make('Coffee', {kind: 'number', target: 2, targetKind: 'atMost'});
  const tidy = await make('Tidy', {times: 1, perDays: 7});
  await setHabitEntry(read, TODAY, {state: 'done', value: 1});
  await setHabitEntry(water, TODAY, {state: 'done', value: 2.5});
  await setHabitEntry(coffee, TODAY, {state: 'done', value: 3});
  // Done on Wednesday: nothing asks for it again before the next one.
  await setHabitEntry(tidy, '2026-11-04', {state: 'done', value: 1});
  await begin();
  const {days, words} = last();
  expect(days.map(({day}) => day)).toEqual([
    '2026-11-06',
    '2026-11-07',
    '2026-11-08',
    '2026-11-09',
    '2026-11-10',
    '2026-11-11',
    '2026-11-12',
  ]);
  expect(days[0]?.habits).toEqual([
    {id: read, title: 'Read', done: true, over: false, number: ''},
    {id: water, title: 'Water', done: false, over: false, number: '2.5 of 8'},
    {id: coffee, title: 'Coffee', done: false, over: true, number: '3 of 2'},
  ]);
  expect(days[1]?.habits.map(({done, over, number}) => [done, over, number])).toEqual([
    [false, false, ''],
    [false, false, '0 of 8'],
    [false, false, '0 of 2'],
  ]);
  expect(days[5]?.habits.map(({id}) => id)).toContain(tidy);
  expect(words.left).toEqual(['All done', '1 left today', '2 left today', '3 left today', '4 left today']);
  expect(words).toMatchObject({title: 'Habits', tick: 'Mark {t} as done', open: 'Open {t}', more: '{n} more'});
});

it('says why it is empty: no habits yet, or none today', async () => {
  await begin();
  expect(last().words['empty']).toBe('No habits yet. Tap to add one.');
  const tidy = await make('Tidy', {times: 1, perDays: 7});
  await setHabitEntry(tidy, '2026-11-04', {state: 'done', value: 1});
  await settle();
  expect(last()).toMatchObject({words: {empty: 'Nothing to do today'}});
  expect(last().days[0]?.habits).toEqual([]);
  await deleteHabit(tidy);
  await services.deleteAllData();
  await settle();
  expect(last().days[0]?.habits).toEqual([]);
});

it('tells every habit, also one not due today, with how each stood on the six days before', async () => {
  const read = await make('Read');
  const water = await make('Water', {kind: 'number', target: 8});
  const tidy = await make('Tidy', {times: 1, perDays: 7});
  await setHabitEntry(read, '2026-11-05', {state: 'done', value: 1});
  await setHabitEntry(read, '2026-11-03', {state: 'skipped', value: 0});
  await setHabitEntry(water, '2026-11-05', {state: 'done', value: 3});
  await setHabitEntry(tidy, '2026-11-04', {state: 'done', value: 1});
  await begin();
  const {all, before, letters, words} = last();
  expect(all).toEqual([
    {id: read, title: 'Read', number: false},
    {id: water, title: 'Water', number: true},
    {id: tidy, title: 'Tidy', number: false},
  ]);
  expect(before.map(({day}) => day)).toEqual([
    '2026-10-31',
    '2026-11-01',
    '2026-11-02',
    '2026-11-03',
    '2026-11-04',
    '2026-11-05',
  ]);
  const marksOf = (id: string) => before.map(({marks}) => marks[id]);
  expect(marksOf(read).at(-1)).toBe('done');
  expect(marksOf(read)[0]).toBe('none');
  expect(marksOf(read)[3]).not.toBe('done');
  expect(marksOf(water).at(-1)).not.toBe('done');
  expect(marksOf(tidy).slice(-2)).toEqual(['done', 'between']);
  expect(letters).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
  expect(words).toMatchObject({ofLastDays: '{n} of the last 7 days', choose: 'Choose a habit'});
});

it('sends a new one when the accent or the language changes', async () => {
  await begin();
  const {hero, heroRaise, onHeroQuiet, heroAccent} = ACCENTS.green.light;
  expect(last().light).toEqual({card: hero, raise: heroRaise, quiet: onHeroQuiet, mark: heroAccent});
  accentPreference.set('violet');
  await settle();
  expect(last().dark).toMatchObject({card: ACCENTS.violet.dark.hero});
  i18n.addResourceBundle('xx', 'translation', {habits: {title: 'Hábitos'}});
  await i18n.changeLanguage('xx');
  await settle();
  expect(last().words['title']).toBe('Hábitos');
});

it('saves what was pressed: at the start, on every return, and when the notifications are put away', async () => {
  const read = await make('Read');
  const press = (id: string, done: boolean) => ({id, habitId: read, day: TODAY, done});
  mockQueue = [press('a', true)];
  await begin();
  expect(last().days[0]?.habits[0]?.done).toBe(true);
  expect(mockQueue).toEqual([]);
  appIs('background');
  mockQueue = [press('b', false)];
  appIs('active');
  await settle();
  expect(await getEntriesOfHabit(read)).toEqual([]);
  expect(last().days[0]?.habits[0]?.done).toBe(false);
  mockQueue = [press('c', true)];
  shadeClosed();
  await settle();
  expect(last().days[0]?.habits[0]?.done).toBe(true);
});

it('does nothing where there is no widget, and keeps the last one when reading fails', async () => {
  mockModule = null;
  await begin();
  expect(mockWritten).toEqual([]);
  mockModule = mockNative;
  await begin();
  const count = mockWritten.length;
  mockModule = {
    ...mockNative,
    writeSnapshot: () => {
      throw new Error('no room');
    },
  };
  await make('Read');
  await settle();
  expect(mockWritten).toHaveLength(count);
});
