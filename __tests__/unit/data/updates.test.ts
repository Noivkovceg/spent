/**
 * Looking for a newer Spent on GitHub (Spent, 3.2): asked only when the user says so or turned it on, one
 * thing at a time, and every way it can go wrong has an answer. The native module is mocked; what it does is
 * tested in Kotlin (updates/GitHubTest.kt).
 */
import {AppState, type AppStateStatus} from 'react-native';
import type * as Updates from '../../../src/data/updates';
import type * as Preferences from '../../../src/platform/updatePreferences';
import type * as ErrorLog from '../../../src/platform/errorLog';

let mockModule: Record<string, jest.Mock> | null = null;
jest.mock('../../../src/native/specs/NativeUpdates', () => ({
  __esModule: true,
  get default() {
    return mockModule; // read at each call, so a case can take the module away
  },
}));
jest.mock('../../../src/platform/getVersion', () => ({getAppVersion: () => '3.1.0'}));

const refuse = (code: string) => () => Promise.reject(Object.assign(new Error(code), {code}));
let updates: typeof Updates;
let preferences: typeof Preferences;
let log: typeof ErrorLog;
let appIs: (state: AppStateStatus) => void = () => undefined;
const module = () => {
  if (mockModule === null) {
    throw new Error('no module');
  }
  return mockModule;
};
beforeEach(() => {
  jest.useFakeTimers({now: new Date('2026-12-29T12:00:00'), advanceTimers: true});
  mockModule = {
    kind: jest.fn(() => 'install'),
    latest: jest.fn(() => Promise.resolve('3.2.0')),
    download: jest.fn(() => Promise.resolve()),
    progress: jest.fn(() => 0),
    stop: jest.fn(),
    install: jest.fn(() => Promise.resolve()),
    tidy: jest.fn(() => Promise.resolve()),
  };
  // One state for the whole app: each case begins with a fresh start of it.
  jest.isolateModules(() => {
    updates = require('../../../src/data/updates') as typeof Updates; // the module under test, typed as itself
    preferences = require('../../../src/platform/updatePreferences') as typeof Preferences; // the same registry's
    log = require('../../../src/platform/errorLog') as typeof ErrorLog; // the same registry's
  });
  preferences.updatesAutoPreference.set(false);
  preferences.updatesAskedOnPreference.set(null);
  preferences.updatesFoundPreference.set(null);
  log.clearErrorLog();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appIs = listener;
    return {remove: () => (appIs = () => undefined)};
  });
  AppState.currentState = 'active';
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const settle = () => jest.advanceTimersByTimeAsync(10);

it('knows what this build can do; without the module, nothing', () => {
  expect(updates.updatesHere()).toBe('install');
  module()['kind']?.mockReturnValue('page');
  expect(updates.updatesHere()).toBe('page');
  module()['kind']?.mockReturnValue('something else');
  expect(updates.updatesHere()).toBe('none');
  mockModule = null;
  expect(updates.updatesHere()).toBe('none');
});

it('asks nobody until it is told to', async () => {
  const stop = updates.startUpdates();
  await settle();
  appIs('active');
  await settle();
  expect(module()['latest']).not.toHaveBeenCalled();
  expect(module()['tidy']).toHaveBeenCalledTimes(1);
  expect(updates.getUpdateState()).toEqual({phase: 'idle'});
  stop();
});

it('finds a newer one, and still knows it after a restart; then that this is the newest', async () => {
  const phases: string[] = [];
  const stop = updates.subscribeUpdateState(() => phases.push(updates.getUpdateState().phase));
  await updates.askForUpdate();
  expect(phases).toEqual(['asking', 'found']);
  expect(updates.getUpdateState()).toEqual({phase: 'found', version: '3.2.0'});
  expect(preferences.updatesFoundPreference.get()).toBe('3.2.0');
  stop();
  module()['latest']?.mockResolvedValue('3.1.0');
  await updates.askForUpdate();
  expect(updates.getUpdateState()).toEqual({phase: 'newest'});
  module()['latest']?.mockResolvedValue(''); // nothing published yet
  await updates.askForUpdate();
  expect(updates.getUpdateState()).toEqual({phase: 'newest'});
  expect(phases).toHaveLength(2);
});

it('says when GitHub could not be reached, without a line in the error log; anything stranger has one', async () => {
  module()['latest']?.mockImplementation(refuse('offline'));
  await updates.askForUpdate();
  expect(updates.getUpdateState()).toEqual({phase: 'trouble', why: 'offline', version: null});
  expect(log.getErrorLog()).toHaveLength(0);
  module()['latest']?.mockImplementation(() => Promise.reject(new Error('odd')));
  await updates.askForUpdate();
  expect(updates.getUpdateState()).toEqual({phase: 'trouble', why: 'failed', version: null});
  expect(log.getErrorLog()).toHaveLength(1);
});

it('downloads, says how far it is, and opens the installer', async () => {
  let finish: () => void = () => undefined;
  module()['download']?.mockReturnValue(new Promise<void>(resolve => (finish = resolve)));
  const running = updates.downloadUpdate('3.2.0');
  module()['progress']?.mockReturnValue(0.4);
  await jest.advanceTimersByTimeAsync(400);
  expect(updates.getUpdateState()).toEqual({phase: 'loading', version: '3.2.0', share: 0.4});
  // One thing at a time.
  await updates.downloadUpdate('3.2.0');
  await updates.askForUpdate();
  expect(module()['download']).toHaveBeenCalledTimes(1);
  expect(module()['latest']).not.toHaveBeenCalled();
  finish();
  await running;
  expect(updates.getUpdateState()).toEqual({phase: 'ready', version: '3.2.0'});
  expect(module()['install']).toHaveBeenCalledWith('3.2.0');
  // Asked again, it is still ready.
  await updates.askForUpdate();
  expect(updates.getUpdateState()).toEqual({phase: 'ready', version: '3.2.0'});
});

it('waits with the installer while the user is elsewhere', async () => {
  AppState.currentState = 'background';
  await updates.downloadUpdate('3.2.0');
  expect(module()['install']).not.toHaveBeenCalled();
  await updates.installUpdate();
  expect(module()['install']).toHaveBeenCalledTimes(1);
});

it('a stopped download is there to go on with; a broken one says why', async () => {
  module()['download']?.mockImplementation(refuse('stopped'));
  await updates.downloadUpdate('3.2.0');
  expect(updates.getUpdateState()).toEqual({phase: 'found', version: '3.2.0'});
  updates.stopUpdate();
  expect(module()['stop']).toHaveBeenCalled();
  for (const why of ['offline', 'space', 'file']) {
    module()['download']?.mockImplementation(refuse(why));
    await updates.downloadUpdate('3.2.0');
    expect(updates.getUpdateState()).toEqual({phase: 'trouble', why, version: '3.2.0'});
  }
});

it('a file that is gone by the time it should be installed is said too', async () => {
  module()['install']?.mockImplementation(refuse('file'));
  await updates.downloadUpdate('3.2.0');
  expect(updates.getUpdateState()).toEqual({phase: 'trouble', why: 'file', version: '3.2.0'});
  await updates.installUpdate();
  expect(module()['install']).toHaveBeenCalledTimes(1);
});

describe('turned on, it looks by itself', () => {
  it('at once, then once a day when the app is opened, and never says a failure', async () => {
    const stop = updates.startUpdates();
    preferences.updatesAutoPreference.set(true);
    await settle();
    expect(module()['latest']).toHaveBeenCalledTimes(1);
    expect(updates.getUpdateState()).toEqual({phase: 'found', version: '3.2.0'});
    appIs('active');
    await settle();
    expect(module()['latest']).toHaveBeenCalledTimes(1);
    jest.setSystemTime(new Date('2026-12-30T08:00:00'));
    module()['latest']?.mockImplementation(refuse('offline'));
    appIs('background');
    appIs('active');
    await settle();
    expect(module()['latest']).toHaveBeenCalledTimes(2);
    expect(updates.getUpdateState()).toEqual({phase: 'found', version: '3.2.0'});
    stop();
    appIs('active');
    await settle();
    expect(module()['latest']).toHaveBeenCalledTimes(2);
  });

  it('does not take the page from a download that began meanwhile', async () => {
    let answer: (version: string) => void = () => undefined;
    module()['latest']?.mockReturnValue(new Promise<string>(resolve => (answer = resolve)));
    preferences.updatesAutoPreference.set(true);
    const stop = updates.startUpdates();
    module()['download']?.mockReturnValue(new Promise<void>(() => undefined));
    void updates.downloadUpdate('3.2.0');
    answer('3.3.0');
    await settle();
    expect(updates.getUpdateState()).toMatchObject({phase: 'loading', version: '3.2.0'});
    stop();
  });

  it('does nothing in a build without it', async () => {
    mockModule = null;
    preferences.updatesAutoPreference.set(true);
    updates.startUpdates()();
    await updates.askForUpdate();
    await updates.downloadUpdate('3.2.0');
    expect(updates.getUpdateState()).toEqual({phase: 'idle'});
  });
});
