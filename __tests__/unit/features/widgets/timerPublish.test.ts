/**
 * What the home-screen timer is told (Spent, stage 1): one JSON snapshot after every change to the time,
 * the language or the accent, and at once on the way out of the app. Real schema and services on the
 * LokiJS harness, the app's real English; only the native module is mocked. The widget reads these
 * very names (android timer/TimerState.kt).
 */
import {AppState, type AppStateStatus} from 'react-native';
import {i18n} from '../../../../src/i18n';
import {startTimerWidget} from '../../../../src/features/widgets/timerPublish';
import {createTask} from '../../../../src/data/services/taskService';
import {createTimeEntry, resumeTimer, startTimer, stopTimer} from '../../../../src/data/services/timeService';
import {getRunningEntry} from '../../../harness/runningEntry';
import {accentPreference} from '../../../../src/ui/accentPreference';
import {ACCENTS, ACCENT_NAMES} from '../../../../src/ui/accents';
import {HOUR_MS, MINUTE_MS} from '../../../../src/domain/time';
import {appLockPreference} from '../../../../src/platform/appLockPreference';
import {
  timerAskHoursPreference,
  timerDuePreference,
  timerNoticePreference,
} from '../../../../src/platform/timerPreferences';
import {seedAccounts, type AccountsSeed} from '../../../harness/accountsSeed';
import * as services from '../../../harness/services';

const mockWritten: string[] = [];
/** The widget's presses not saved yet, as the phone keeps them. */
let mockQueue: Array<{id: string}> = [];
let mockModule: object | null = null;
const mockNative = {
  writeSnapshot: (json: string) => mockWritten.push(json),
  readActions: () => JSON.stringify(mockQueue),
  removeActions: (ids: string[]) => {
    mockQueue = mockQueue.filter(press => !ids.includes(press.id));
  },
};
jest.mock('../../../../src/native/specs/NativeTimerWidget', () => ({
  __esModule: true,
  get default() {
    return mockModule; // read at each call, so a suite can take the module away
  },
}));

interface Timer {
  id: string;
  title: string;
  startAt: number;
  plannedMs: number;
  dueAt: number;
}
interface Snapshot {
  ready: boolean;
  day: string;
  dayMs: number;
  timers: Timer[];
  stopped: (Timer & {endAt: number}) | null;
  notice: boolean;
  askAfterMs: number;
  quick: Array<{title: string; taskId: string; categoryId: string}>;
  light: object;
  dark: object;
  words: Record<string, string>;
}
const last = (): Snapshot => JSON.parse(mockWritten.at(-1) ?? 'null') as Snapshot; // the publisher's own JSON

const TODAY = '2026-11-06';
const at = (clock: string, day = TODAY): number => new Date(`${day}T${clock}:00`).getTime();

let seed: AccountsSeed;
let stop: () => void = () => undefined;
let appIs: (state: AppStateStatus) => void = () => undefined;
let shadeClosed: () => void = () => undefined;
beforeEach(async () => {
  jest.useFakeTimers({now: at('12:00'), advanceTimers: true});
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
  timerNoticePreference.set(true);
  timerDuePreference.set(true);
  timerAskHoursPreference.set(3);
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
  stop = startTimerWidget();
  await settle();
};
const did = (title: string, from: string, to: string, categoryId: string | null = null) =>
  createTimeEntry(seed.userId, {title, categoryId, startAt: at(from), endAt: at(to)});

it('tells the timer going on, the finished time of the day, and what to start again', async () => {
  const report = await createTask(seed.userId, {title: 'Report'});
  await did('Swim', '06:00', '06:30');
  await did('Walk', '07:00', '07:30');
  await did('Lunch', '08:00', '08:15', seed.snacks);
  await createTimeEntry(seed.userId, {taskId: report, startAt: at('09:00'), endAt: at('09:10')});
  const id = await startTimer(seed.userId, {title: 'Cooking'}, {startAt: at('11:00')});
  await begin();
  expect(last()).toMatchObject({
    ready: true,
    day: TODAY,
    dayMs: 85 * MINUTE_MS, // the running hour is not in it: the widget adds it as it grows
    timers: [{id, title: 'Cooking', startAt: at('11:00')}],
    // Three fit on the widget; it leaves out those that run.
    quick: [
      {title: 'Cooking', taskId: '', categoryId: ''},
      {title: 'Report', taskId: report, categoryId: ''},
      {title: 'Lunch', taskId: '', categoryId: seed.snacks},
      {title: 'Walk', taskId: '', categoryId: ''},
      {title: 'Swim', taskId: '', categoryId: ''},
    ],
    // The widget fills these in by itself while the app is closed.
    words: {stop: 'Stop', hoursMinutes: '{h} h {m} min', minutes: '{m} min', openToStart: 'Open Spent to begin'},
  });
  expect(last().words['startOf']).toContain('{t}');
});

it('names nothing of the past while Spent is locked, and still tells the timer going on', async () => {
  await did('Walk', '07:00', '07:30');
  await startTimer(seed.userId, {title: 'Cooking'}, {startAt: at('11:00')});
  await begin();
  expect(last().quick).toHaveLength(2);
  appLockPreference.set(true);
  await settle();
  expect(last()).toMatchObject({quick: [], timers: [{title: 'Cooking'}], dayMs: 30 * MINUTE_MS});
  appLockPreference.set(false);
  await settle();
  expect(last().quick).toHaveLength(2);
});

it('sends a new one after a start and a stop, and one for a burst of changes', async () => {
  await begin();
  expect(last().timers).toEqual([]);
  mockWritten.length = 0;
  await startTimer(seed.userId, {title: 'Walk'});
  await settle();
  expect(last().timers).toMatchObject([{title: 'Walk'}]);
  await stopTimer(seed.userId);
  await settle();
  expect(last().timers).toEqual([]);
  expect(mockWritten).toHaveLength(2);
  mockWritten.length = 0;
  await did('Swim', '06:00', '06:30');
  await did('Walk', '07:00', '07:30');
  await did('Lunch', '08:00', '08:15');
  await settle();
  expect(mockWritten).toHaveLength(1);
});

it('sends a new one when the accent or the language changes', async () => {
  await begin();
  const {hero, heroRaise, onHeroQuiet, heroAccent} = ACCENTS.green.light;
  expect(last().light).toEqual({card: hero, raise: heroRaise, quiet: onHeroQuiet, mark: heroAccent});
  accentPreference.set('violet');
  await settle();
  expect(last().light).toMatchObject({card: ACCENTS.violet.light.hero});
  expect(last().dark).toMatchObject({card: ACCENTS.violet.dark.hero});
  i18n.addResourceBundle('xx', 'translation', {time: {stop: 'Halt'}});
  await i18n.changeLanguage('xx');
  await settle();
  expect(last().words['stop']).toBe('Halt');
});

it('asks to open the app until there is a user, and is told as soon as there is one', async () => {
  await services.deleteAllData();
  await begin();
  expect(last()).toMatchObject({ready: false, timers: [], stopped: null, quick: []});
  await services.createUser('Ravi', '');
  await settle();
  expect(last().ready).toBe(true);
});

it('a change made just before leaving the app is sent at once: no timer runs behind another app', async () => {
  await begin();
  mockWritten.length = 0;
  await startTimer(seed.userId, {title: 'Walk'});
  appIs('background');
  await jest.advanceTimersByTimeAsync(5); // well inside the wait for a burst
  expect(mockWritten).toHaveLength(1);
  expect(last().timers).toMatchObject([{title: 'Walk'}]);
  // One made while away (the undo strip closing) does not wait either.
  await stopTimer(seed.userId);
  await jest.advanceTimersByTimeAsync(5);
  expect(last().timers).toEqual([]);
});

it('saves what was pressed on the widget, at the start and on every return to the app', async () => {
  const press = (id: string, type: 'start' | 'stop', clock: string) => ({
    id,
    type,
    at: at(clock),
    title: 'Walk',
    taskId: '',
    categoryId: '',
  });
  mockQueue = [press('a', 'start', '11:30')];
  await begin();
  expect(last().timers).toMatchObject([{id: 'a', title: 'Walk', startAt: at('11:30')}]);
  appIs('background');
  mockQueue = [press('b', 'stop', '11:50')];
  appIs('active');
  await settle();
  expect(last()).toMatchObject({timers: [], dayMs: 20 * MINUTE_MS});
  expect(mockQueue).toEqual([]);
  expect(await getRunningEntry(seed.userId)).toBeNull();
});

it('tells every timer that runs, the one started last first, and counts no minute twice', async () => {
  await did('Swim', '06:00', '06:30');
  const work = await startTimer(seed.userId, {title: 'Work'}, {startAt: at('09:00')});
  await did('Lunch', '10:00', '10:30');
  await did('Tea', '08:45', '09:15');
  const call = await startTimer(seed.userId, {title: 'Call'}, {startAt: at('11:00')});
  const unnamed = await startTimer(seed.userId, {}, {startAt: at('11:30')});
  await begin();
  // From 09:00 on the widget counts by itself, so of the tea only its first quarter is told.
  expect(last()).toMatchObject({timers: [{id: unnamed, title: ''}, {id: call}, {id: work}], dayMs: 45 * MINUTE_MS});
  expect(last().words['more']).toContain('{n}');
});

it('names the one just stopped, for as long as a press takes that back', async () => {
  const walk = await startTimer(seed.userId, {title: 'Walk'}, {startAt: at('11:00')});
  await stopTimer(seed.userId, at('11:59'));
  await begin();
  expect(last()).toMatchObject({timers: [], stopped: {id: walk, title: 'Walk', endAt: at('11:59')}});
  await resumeTimer(walk);
  await settle();
  expect(last()).toMatchObject({timers: [{id: walk}], stopped: null});
  await stopTimer(seed.userId, at('11:50'));
  await settle();
  expect(last().stopped).toBeNull();
});

it('tells whether to show it and when to ask, and hears a Stop pressed among the notifications', async () => {
  const id = await startTimer(seed.userId, {title: 'Walk'}, {startAt: at('11:00')});
  await begin();
  expect(last()).toMatchObject({notice: true, askAfterMs: 3 * HOUR_MS});
  timerNoticePreference.set(false);
  timerAskHoursPreference.set(0);
  await settle();
  expect(last()).toMatchObject({notice: false, askAfterMs: 0, timers: [{id}]});
  const pressed = {id: 's', type: 'stop', at: at('11:30'), title: '', taskId: '', categoryId: ''};
  mockQueue = [pressed];
  shadeClosed();
  await settle();
  expect(last().timers).toEqual([]);
});

it('sends nothing once stopped, nor on a phone without the widget', async () => {
  await begin();
  stop();
  mockWritten.length = 0;
  await startTimer(seed.userId, {title: 'Walk'});
  accentPreference.set('teal');
  await settle();
  mockModule = null;
  await begin();
  expect(mockWritten).toEqual([]);
});

it('says when the time planned for the task is used up, counting what was spent on it before', async () => {
  const report = await createTask(seed.userId, {title: 'Report', minutes: 60});
  await createTimeEntry(seed.userId, {taskId: report, startAt: at('09:00'), endAt: at('09:20')});
  await startTimer(seed.userId, {taskId: report}, {startAt: at('11:50')});
  await begin();
  expect(last().timers[0]).toMatchObject({plannedMs: 60 * MINUTE_MS, dueAt: at('12:30')});
  expect(last().words['due']).toContain('{t}');
  // Switched off, there is nothing to tell.
  timerDuePreference.set(false);
  await settle();
  expect(last().timers[0]).toMatchObject({plannedMs: 0, dueAt: 0});
});

it('has nothing to say of a task with no plan, or with its plan used up before', async () => {
  const report = await createTask(seed.userId, {title: 'Report'});
  await startTimer(seed.userId, {taskId: report}, {startAt: at('11:50')});
  await begin();
  expect(last().timers[0]).toMatchObject({plannedMs: 0, dueAt: 0});
  await stopTimer(seed.userId);
  const call = await createTask(seed.userId, {title: 'Call', minutes: 10});
  await createTimeEntry(seed.userId, {taskId: call, startAt: at('09:00'), endAt: at('09:20')});
  await startTimer(seed.userId, {taskId: call});
  await settle();
  expect(last().timers[0]).toMatchObject({title: 'Call', dueAt: 0});
});
