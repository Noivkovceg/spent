/**
 * What the home-screen stats are told (Spent): one JSON snapshot of the week after every change to money,
 * time or habits, the language, the accent, or what may be seen on the home screen. Real schema and services
 * on the LokiJS harness, the app's real English; only the native module is mocked. The widgets read these
 * very names (android stats/StatsState.kt).
 */
import {i18n} from '../../../../src/i18n';
import {startStatsWidget} from '../../../../src/features/widgets/statsPublish';
import {createHabit, setHabitEntry} from '../../../../src/data/services/habitService';
import {createRefund} from '../../../../src/data/services/refundService';
import {createTimeEntry} from '../../../../src/data/services/timeService';
import {appLockPreference} from '../../../../src/platform/appLockPreference';
import {weekStartPreference} from '../../../../src/platform/weekStart';
import {widgetAmountsPreference} from '../../../../src/platform/widgetPreferences';
import {accentPreference} from '../../../../src/ui/accentPreference';
import {ACCENTS, ACCENT_NAMES} from '../../../../src/ui/accents';
import {seedAccounts, type AccountsSeed} from '../../../harness/accountsSeed';
import * as services from '../../../harness/services';

const mockWritten: string[] = [];
let mockModule: object | null = null;
const mockNative = {writeSnapshot: (json: string) => mockWritten.push(json)};
jest.mock('../../../../src/native/specs/NativeStatsWidget', () => ({
  __esModule: true,
  get default() {
    return mockModule; // read at each call, so a suite can take the module away
  },
}));

interface Snapshot {
  ready: boolean;
  days: string[];
  letters: string[];
  money: {
    title: string;
    figure: string;
    note: string;
    days: number[];
    changes: string[];
    briefChanges: string[];
    top: Array<{title: string; figure: string}>;
  };
  time: {days: number[]; before: number[]; top: Array<{title: string; amount: number}>};
  habits: {
    days: number[];
    before: number[];
    top: Array<{title: string; earlier: number; doneToday: boolean}>;
    times: string[];
  };
  light: {card: string; mark: string};
  words: Record<string, string>;
}
const last = (): Snapshot => JSON.parse(mockWritten.at(-1) ?? 'null') as Snapshot; // the publisher's own JSON

const TODAY = '2026-11-06' as const;
const HOUR = 3_600_000;
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
let seed: AccountsSeed;
let stop: () => void = () => undefined;
beforeEach(async () => {
  jest.useFakeTimers({now: new Date(`${TODAY}T12:00:00`), advanceTimers: true});
  mockModule = mockNative;
  weekStartPreference.set('monday');
  seed = await seedAccounts();
  mockWritten.length = 0;
});
afterEach(async () => {
  stop();
  accentPreference.set(ACCENT_NAMES[0]);
  appLockPreference.set(false);
  weekStartPreference.set('sunday');
  widgetAmountsPreference.set(true);
  await i18n.changeLanguage('en');
  jest.useRealTimers();
});
/** Past the wait that gathers a burst of changes, and the reads after it. */
const settle = async () => {
  await jest.advanceTimersByTimeAsync(1100);
  await jest.advanceTimersByTimeAsync(50);
};
const begin = async () => {
  stop = startStatsWidget();
  await settle();
};
const pay = (date: string, amount: number, category = seed.snacks) =>
  services.createExpense(seed.userId, 'Anything', amount, '', category, date);
const timed = (title: string, day: string, from: string, to: string) =>
  createTimeEntry(seed.userId, {title, startAt: at(day, from), endAt: at(day, to)}, at(TODAY, '12:00'));

it('tells the week: each day, how it stands next to last week by each day, and the most of it', async () => {
  const taxi = await services.createCategory('Taxi', seed.userId, 'car', '#222222', 'expense');
  await pay('2026-11-02T09:00:00', 120, taxi);
  const snack = await pay(`${TODAY}T09:00:00`, 30.5);
  await createRefund(snack, {amount: 10, date: TODAY, note: ''});
  await pay('2026-10-26T09:00:00', 100);
  await pay('2026-10-30T09:00:00', 60);
  await timed('Work', TODAY, '09:00', '11:00');
  await timed('Work', '2026-10-27', '09:00', '12:00');
  const read = await createHabit(seed.userId, {title: 'Read', color: '#4588BB'});
  await setHabitEntry(read, '2026-11-03', {state: 'done', value: 1});
  await setHabitEntry(read, TODAY, {state: 'done', value: 1});
  await begin();
  const {ready, days, letters, money, time, habits, words} = last();
  expect(ready).toBe(true);
  expect(days).toEqual([
    '2026-11-02',
    '2026-11-03',
    '2026-11-04',
    '2026-11-05',
    '2026-11-06',
    '2026-11-07',
    '2026-11-08',
  ]);
  expect(letters).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  expect(money).toMatchObject({title: 'Spent this week', brief: 'Spent', figure: '₹140.50', note: ''});
  expect(money.days).toEqual([120, 0, 0, 0, 20.5, 0, 0]);
  expect(money.changes[0]).toBe('₹40.50 more than last week by now');
  expect(money.changes[4]).toBe('₹19.50 less than last week by now');
  expect(money.briefChanges[4]).toBe('₹19.50 less than last week');
  expect(money.top).toEqual([
    {title: 'Taxi', figure: '₹120'},
    {title: 'Snacks', figure: '₹20.50'},
  ]);
  expect(time.days).toEqual([0, 0, 0, 0, 2 * HOUR, 0, 0]);
  expect(time.before[6]).toBe(3 * HOUR);
  expect(time.top).toEqual([{title: 'Work', amount: 2 * HOUR}]);
  expect(habits).toMatchObject({days: [0, 1, 0, 0, 1, 0, 0], before: []});
  expect(habits.top).toEqual([{id: read, title: 'Read', earlier: 1, doneToday: true}]);
  expect(habits.times.slice(0, 3)).toEqual(['0 times', '1 time', '2 times']);
  expect(words).toMatchObject({
    more: '{f} more than last week by now',
    lessBrief: '{f} less than last week',
    most: 'Most: {t}, {f}',
    openToSee: 'Open Spent to see this week',
  });
});

it('the same as last week says so, and more back than spent is money back', async () => {
  await pay('2026-10-27T09:00:00', 50);
  const paid = await pay('2026-11-03T09:00:00', 50);
  await begin();
  expect(last().money.changes[6]).toBe('The same as last week by now');
  await createRefund(paid, {amount: 50, date: TODAY, note: ''});
  await services.deleteExpenseById(paid);
  const old = await pay('2026-10-27T10:00:00', 80);
  await createRefund(old, {amount: 25, date: TODAY, note: ''});
  await settle();
  expect(last().money.figure).toBe(i18n.t('refund.back', {amount: '₹25'}));
});

it('hides amounts when they are not to be seen, and what was done too when the app is locked', async () => {
  await pay(`${TODAY}T09:00:00`, 30);
  await timed('Work', TODAY, '09:00', '11:00');
  widgetAmountsPreference.set(false);
  await begin();
  expect(last().money).toMatchObject({
    figure: i18n.t('widget.hidden'),
    note: 'Amounts are hidden',
    days: [],
    changes: [],
    briefChanges: [],
    top: [],
  });
  expect(last().time.top).toHaveLength(1);
  widgetAmountsPreference.set(true);
  appLockPreference.set(true);
  await settle();
  expect(last().money.days).toEqual([]);
  expect(last().time.top).toEqual([]);
  expect(JSON.stringify(last())).not.toContain('Work');
});

it('sends a new one when the accent or the language changes, and says when there is nobody yet', async () => {
  await begin();
  accentPreference.set('violet');
  await settle();
  expect(last().light).toMatchObject({card: ACCENTS.violet.light.hero, mark: ACCENTS.violet.light.heroAccent});
  i18n.addResourceBundle('xx', 'translation', {statsWidget: {spent: 'Gastado'}});
  await i18n.changeLanguage('xx');
  await settle();
  expect(last().money.title).toBe('Gastado');
  await services.deleteAllData();
  await settle();
  expect(last().ready).toBe(false);
});

it('does nothing where there is no widget, and keeps the last one when writing fails', async () => {
  mockModule = null;
  await begin();
  expect(mockWritten).toEqual([]);
  mockModule = mockNative;
  await begin();
  const count = mockWritten.length;
  expect(count).toBeGreaterThan(0);
  mockModule = {
    writeSnapshot: () => {
      throw new Error('no room');
    },
  };
  await pay(`${TODAY}T09:00:00`, 30);
  await settle();
  expect(mockWritten).toHaveLength(count);
});
