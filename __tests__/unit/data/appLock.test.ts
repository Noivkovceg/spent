/**
 * When the app lock asks and what it covers meanwhile (Spent): on a cold start, after more than a minute
 * out of sight, never in a loop with its own question, and never for good once the phone has no screen
 * lock. Only the native module is played; each case is a fresh start of the app.
 */
import type {AppStateStatus} from 'react-native';

const mockAsk = jest.fn<Promise<string>, [string]>();
let mockAwayMs = 0;
const mockSecure: boolean[] = [];
let mockModule: object | null = null;
jest.mock('../../../src/native/specs/NativeAppLock', () => ({
  __esModule: true,
  get default() {
    return mockModule; // read at each call, so a case can take the module away
  },
}));

interface Loaded {
  lock: typeof import('../../../src/data/appLock');
  preferences: typeof import('../../../src/platform/appLockPreference');
  log: typeof import('../../../src/platform/errorLog');
  dismissKeyboard: jest.SpyInstance;
}

let appIs: (state: AppStateStatus) => void = () => undefined;
let app: Loaded;
/** The app's process begins, with the lock on or off. */
const begin = (on: boolean): Loaded => {
  // Not isolateModules: react-native hands out its parts when they are first used, after the start too.
  jest.resetModules();
  // Each `require` returns the module's own type; one registry, so they share the phone's storage.
  const {AppState, Keyboard} = require('react-native') as typeof import('react-native');
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appIs = listener;
    return {remove: () => (appIs = () => undefined)};
  });
  app = {
    preferences: require('../../../src/platform/appLockPreference') as Loaded['preferences'],
    log: require('../../../src/platform/errorLog') as Loaded['log'],
    lock: require('../../../src/data/appLock') as Loaded['lock'],
    dismissKeyboard: jest.spyOn(Keyboard, 'dismiss'),
  };
  app.preferences.appLockPreference.set(on);
  return app;
};

/** Lets the answered question reach the lock. */
const settle = async () => {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
};

/** Out of sight and back again; the phone counted `awayMs` in between. */
const goAway = async (awayMs: number) => {
  appIs('background');
  const meanwhile = app.lock.getLockCover();
  mockAwayMs = awayMs;
  appIs('active');
  await settle();
  return meanwhile;
};

let stop: () => void = () => undefined;
beforeEach(() => {
  mockModule = {
    ask: mockAsk,
    takeAwayMs: () => {
      const away = mockAwayMs;
      mockAwayMs = 0;
      return away;
    },
    setSecure: (on: boolean) => mockSecure.push(on),
  };
  mockAsk.mockReset().mockResolvedValue('passed');
  mockAwayMs = 0;
  mockSecure.length = 0;
});
afterEach(() => {
  stop();
  stop = () => undefined;
  jest.restoreAllMocks();
});

describe('off, as everyone begins', () => {
  it('never covers, never asks and never hides the picture', async () => {
    const {lock} = begin(false);
    stop = lock.startAppLock();
    expect(lock.getLockCover()).toBe('open');
    expect(await goAway(60 * 60_000)).toBe('open');
    expect(lock.getLockCover()).toBe('open');
    expect(mockAsk).not.toHaveBeenCalled();
    expect(mockSecure).toEqual([false]);
  });

  it('is off where the phone cannot be asked, whatever is stored', () => {
    mockModule = null;
    const {lock} = begin(true);
    stop = lock.startAppLock();
    expect(lock.hasAppLock()).toBe(false);
    expect(lock.getLockCover()).toBe('open');
  });
});

describe('a cold start with the lock on', () => {
  it('begins covered, asks once by itself, and opens when the phone says yes', async () => {
    const {lock} = begin(true);
    expect(lock.getLockCover()).toBe('locked');
    const seen: string[] = [];
    lock.subscribeLockCover(() => seen.push(lock.getLockCover()));
    stop = lock.startAppLock();
    expect(mockSecure).toEqual([true]);
    expect(lock.getLockCover()).toBe('locked');
    await settle();
    expect(seen).toEqual(['open']);
    expect(mockAsk).toHaveBeenCalledTimes(1);
    expect(mockAsk).toHaveBeenCalledWith('Unlock Spent');
  });

  it.each(['dismissed', 'failed', 'something new'])(
    'stays covered when the answer is %s, until the button',
    async answer => {
      mockAsk.mockResolvedValueOnce(answer);
      const {lock} = begin(true);
      stop = lock.startAppLock();
      await settle();
      expect(lock.getLockCover()).toBe('locked');
      // The phone's own page took the app out of sight for a moment: that does not ask again.
      await goAway(0);
      expect(lock.getLockCover()).toBe('locked');
      expect(mockAsk).toHaveBeenCalledTimes(1);
      await lock.unlock();
      expect(lock.getLockCover()).toBe('open');
    },
  );

  it('a question that breaks leaves it covered and is written down', async () => {
    mockAsk.mockRejectedValueOnce(new Error('no window'));
    const {lock, log} = begin(true);
    stop = lock.startAppLock();
    await settle();
    expect(lock.getLockCover()).toBe('locked');
    expect(log.getErrorLog()[0]?.message).toContain('no window');
  });

  it('opens and turns itself off, to be told, when the phone has no screen lock any more', async () => {
    mockAsk.mockResolvedValueOnce('noScreenLock');
    const {lock, preferences} = begin(true);
    stop = lock.startAppLock();
    await settle();
    expect(lock.getLockCover()).toBe('open');
    expect(preferences.appLockPreference.get()).toBe(false);
    expect(preferences.appLockDroppedPreference.get()).toBe(true);
    expect(mockSecure).toEqual([true, false]);
  });
});

describe('out of sight and back, with the lock on', () => {
  const unlocked = async () => {
    const loaded = begin(true);
    stop = loaded.lock.startAppLock();
    await settle();
    mockAsk.mockClear();
    return loaded;
  };

  it('is covered while away, and open again at once within a minute', async () => {
    const {lock} = await unlocked();
    expect(await goAway(60_000)).toBe('away');
    expect(lock.getLockCover()).toBe('open');
    expect(mockAsk).not.toHaveBeenCalled();
  });

  it('asks after more than a minute, and puts the keyboard away', async () => {
    const {lock, dismissKeyboard} = await unlocked();
    mockAsk.mockResolvedValueOnce('dismissed');
    expect(await goAway(60_001)).toBe('away');
    expect(lock.getLockCover()).toBe('locked');
    expect(mockAsk).toHaveBeenCalledTimes(1);
    expect(dismissKeyboard).toHaveBeenCalled();
  });

  it('a slow PIN on the phone’s own page does not lock it again (the phone starts counting anew)', async () => {
    const {lock} = await unlocked();
    await goAway(5 * 60_000);
    expect(lock.getLockCover()).toBe('open');
    await goAway(0);
    expect(lock.getLockCover()).toBe('open');
    expect(mockAsk).toHaveBeenCalledTimes(1);
  });

  it('left covered and come back to much later, it asks by itself again', async () => {
    const {lock} = await unlocked();
    mockAsk.mockResolvedValue('dismissed');
    await goAway(2 * 60_000);
    await goAway(2 * 60_000);
    expect(lock.getLockCover()).toBe('locked');
    expect(mockAsk).toHaveBeenCalledTimes(2);
  });

  it('stays covered behind the quick-add sheet, which is a window of its own', async () => {
    const {lock} = await unlocked();
    await goAway(-1);
    expect(lock.getLockCover()).toBe('away');
    expect(mockAsk).not.toHaveBeenCalled();
  });

  it('a window made anew while the process lived on goes by how long the old one was gone', async () => {
    const {lock} = await unlocked();
    stop();
    expect(lock.getLockCover()).toBe('away');
    mockAwayMs = 10 * 60_000;
    mockAsk.mockResolvedValueOnce('dismissed');
    stop = lock.startAppLock();
    expect(lock.getLockCover()).toBe('locked');
    await settle();

    await lock.unlock();
    appIs('background');
    stop();
    mockAwayMs = 1000;
    stop = lock.startAppLock();
    expect(lock.getLockCover()).toBe('open');
  });
});

describe('the switch', () => {
  it.each([true, false])('moves to %s only once the phone’s lock was passed', async on => {
    const {lock, preferences} = begin(!on);
    mockAsk.mockResolvedValueOnce('dismissed');
    expect(await lock.changeAppLock(on)).toBe('dismissed');
    expect(preferences.appLockPreference.get()).toBe(!on);
    expect(await lock.changeAppLock(on)).toBe('passed');
    expect(preferences.appLockPreference.get()).toBe(on);
    expect(mockAsk).toHaveBeenLastCalledWith(on ? 'Lock Spent' : "Turn off Spent's lock");
  });

  it('without a screen lock it cannot be turned on, and can be turned off', async () => {
    mockAsk.mockResolvedValue('noScreenLock');
    const {lock, preferences} = begin(false);
    expect(await lock.changeAppLock(true)).toBe('noScreenLock');
    expect(preferences.appLockPreference.get()).toBe(false);
    preferences.appLockPreference.set(true);
    expect(await lock.changeAppLock(false)).toBe('passed');
    expect(preferences.appLockPreference.get()).toBe(false);
  });

  it('turned on, it hides the picture at once and does not cover the app that is open', async () => {
    const {lock} = begin(false);
    stop = lock.startAppLock();
    await lock.changeAppLock(true);
    expect(mockSecure).toEqual([false, true]);
    expect(lock.getLockCover()).toBe('open');
  });
});
