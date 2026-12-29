/**
 * What the "left to spend" widget is told (Spent): one line for every day to the end of the month, so the
 * widget is right about today with the app closed, and no figure at all where amounts are hidden or the app
 * is locked. Real schema and services on the LokiJS harness; only the native module is mocked. The widget
 * reads these very names (android boards/PlanState.kt).
 */
import {startBudgetWidget} from '../../../../src/features/widgets/budgetPublish';
import {appLockPreference} from '../../../../src/platform/appLockPreference';
import {widgetAmountsPreference} from '../../../../src/platform/widgetPreferences';
import {accentPreference} from '../../../../src/ui/accentPreference';
import {ACCENTS, ACCENT_NAMES} from '../../../../src/ui/accents';
import * as services from '../../../harness/services';

const mockWritten: Array<[string, string]> = [];
let mockModule: object | null = null;
const mockNative = {write: (part: string, json: string) => mockWritten.push([part, json])};
jest.mock('../../../../src/native/specs/NativeBoards', () => ({
  __esModule: true,
  get default() {
    return mockModule; // read at each call, so a suite can take the module away
  },
}));

interface Snapshot {
  ready: boolean;
  hidden: boolean;
  budget: boolean;
  days: Array<{day: string; title: string; figure: string; note: string; spent: number; over: boolean}>;
  light: {card: string};
  words: Record<string, string>;
}
const last = (): Snapshot => JSON.parse(mockWritten.at(-1)?.[1] ?? 'null') as Snapshot; // the publisher's own JSON

let userId: string;
let food: string;
let stop: () => void = () => undefined;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date('2026-11-26T12:00:00'), advanceTimers: true});
  mockModule = mockNative;
  widgetAmountsPreference.set(true);
  await services.deleteAllData();
  userId = await services.createUser('Aman', '');
  await services.createCurrency('TMT', 'm', 'Turkmenistan Manat', userId);
  food = await services.createCategory('Food', userId, 'pizza', '#111111', 'expense');
  mockWritten.length = 0;
});
afterEach(() => {
  stop();
  accentPreference.set(ACCENT_NAMES[0]);
  appLockPreference.set(false);
  widgetAmountsPreference.set(true);
  jest.useRealTimers();
});
const settle = async () => {
  await jest.advanceTimersByTimeAsync(1100);
  await jest.advanceTimersByTimeAsync(50);
};
const begin = async () => {
  stop = startBudgetWidget();
  await settle();
};
const plan = (amount: number) => services.upsertBudget(userId, amount, {kind: 'month', yearMonth: '2026-11'});
const spend = (amount: number, day = '2026-11-20') =>
  services.createExpense(userId, 'Groceries', amount, '', food, `${day}T10:00:00`);

it('tells what is left on every day to the end of the month, and what that is for the day', async () => {
  await plan(1000);
  await spend(250);
  await begin();
  expect(mockWritten.at(-1)?.[0]).toBe('budget');
  expect(last()).toMatchObject({ready: true, hidden: false, budget: true});
  expect(last().days.map(({day}) => day)).toEqual([
    '2026-11-26',
    '2026-11-27',
    '2026-11-28',
    '2026-11-29',
    '2026-11-30',
  ]);
  expect(last().days[0]).toMatchObject({title: 'Left this month', spent: 0.25, over: false});
  expect(last().days[0]?.figure).toMatch(/750/);
  expect(last().days[0]?.note).toMatch(/150/);
  expect(last().days[4]?.note).toMatch(/750/);
});

it('says by how much a month is over', async () => {
  await plan(1000);
  await spend(1040);
  await begin();
  expect(last().days[0]).toMatchObject({title: "Over this month's budget", spent: 1, over: true, note: ''});
  expect(last().days[0]?.figure).toMatch(/40/);
});

it('gives no figure away where amounts are hidden or the app is locked', async () => {
  await plan(1000);
  await spend(250);
  widgetAmountsPreference.set(false);
  await begin();
  expect(last()).toMatchObject({hidden: true, days: [], words: {mask: expect.stringMatching(/^\D+$/)}});
  expect(mockWritten.at(-1)?.[1]).not.toMatch(/750|0\.25/);
  widgetAmountsPreference.set(true);
  await settle();
  expect(last().hidden).toBe(false);
  appLockPreference.set(true);
  await settle();
  expect(last()).toMatchObject({hidden: true, days: []});
});

it('says where there is no budget, and is not ready before there is a user', async () => {
  await begin();
  expect(last()).toMatchObject({ready: true, budget: false, days: []});
  await services.deleteAllData();
  await settle();
  expect(last()).toMatchObject({ready: false, days: []});
});

it('sends a new one when the accent changes', async () => {
  await begin();
  accentPreference.set('violet');
  await settle();
  expect(last().light.card).toBe(ACCENTS.violet.light.hero);
});

it('does nothing where there is no such widget, and keeps the last one when it cannot be written', async () => {
  mockModule = null;
  await begin();
  expect(mockWritten).toEqual([]);
  mockModule = mockNative;
  await begin();
  const count = mockWritten.length;
  mockModule = {
    write: () => {
      throw new Error('no room');
    },
  };
  await plan(500);
  await settle();
  expect(mockWritten).toHaveLength(count);
});
