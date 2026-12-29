import {AppState, Keyboard} from 'react-native';
import {MINUTE_MS} from '../domain/time';
import {i18n} from '../i18n';
import NativeAppLock from '../native/specs/NativeAppLock';
import {appLockDroppedPreference, appLockPreference} from '../platform/appLockPreference';
import {appendErrorLog} from '../platform/errorLog';

/**
 * The app lock (Spent): with it on, the app opens only after the phone's own lock was passed, on a cold
 * start and after more than a minute out of sight. The phone asks and checks; this decides when, and what
 * is covered meanwhile (ui/molecules/AppLock draws it). The only module that talks to the native one
 * (.dependency-cruiser.cjs); without it (iOS, jest) the lock is never on.
 *
 * The quick-add sheet, the widgets and the timer's Stop do not pass here: they write something down and
 * show nothing of what was written before.
 */

/** Longer out of sight than this, and it asks again. */
const AWAY_MS = MINUTE_MS;

/**
 * open: the app as it is. away: out of sight with the lock on, covered so that coming back late shows
 * nothing, not even for a moment. locked: covered until the phone's lock is passed.
 */
export type LockCover = 'open' | 'away' | 'locked';

const ANSWERS = ['passed', 'dismissed', 'noScreenLock', 'failed'] as const;
export type LockAnswer = (typeof ANSWERS)[number];

/** True where the phone's lock can be asked for. */
export const hasAppLock = (): boolean => NativeAppLock !== null;

const isOn = (): boolean => hasAppLock() && appLockPreference.get();

/** Null until first asked for: a process begins locked, whichever window it was started for. */
let cover: LockCover | null = null;
const listeners = new Set<() => void>();

export const getLockCover = (): LockCover => (cover ??= isOn() ? 'locked' : 'open');

export const subscribeLockCover = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const setCover = (next: LockCover): void => {
  if (getLockCover() !== next) {
    cover = next;
    listeners.forEach(listener => listener());
  }
};

const ask = async (title: string): Promise<LockAnswer> => {
  try {
    const answer = await NativeAppLock?.ask(title);
    return ANSWERS.find(known => known === answer) ?? 'failed';
  } catch (error) {
    appendErrorLog(error, false);
    return 'failed';
  }
};

/** Asks for the phone's lock and opens the app if it was passed; otherwise it stays covered. */
export const unlock = async (): Promise<void> => {
  const answer = await ask(i18n.t('appLock.unlockPrompt'));
  if (answer === 'noScreenLock') {
    // The phone's lock was taken away, which itself needs the PIN: nobody is shut out of their own records.
    appLockDroppedPreference.set(true);
    appLockPreference.set(false);
  }
  if (answer === 'passed' || answer === 'noScreenLock') {
    setCover('open');
  }
};

/** Turns the lock on or off, either only once the phone's lock was passed. */
export const changeAppLock = async (on: boolean): Promise<LockAnswer> => {
  const answer = await ask(i18n.t(on ? 'appLock.title' : 'appLock.turnOffPrompt'));
  if (answer === 'passed' || (answer === 'noScreenLock' && !on)) {
    appLockPreference.set(on);
    return 'passed';
  }
  return answer;
};

const leave = (): void => {
  if (isOn() && getLockCover() === 'open') {
    setCover('away');
  }
};

const comeBack = (): void => {
  const awayMs = NativeAppLock?.takeAwayMs() ?? 0;
  if (awayMs < 0) {
    return; // the quick-add sheet has come up; the app's own window is still out of sight behind it
  }
  if (isOn() && awayMs > AWAY_MS) {
    Keyboard.dismiss();
    setCover('locked');
    void unlock();
  } else if (getLockCover() === 'away') {
    setCover('open');
  }
};

/** Follows the app in and out of sight; asks at once when it begins locked. Returns the stop function. */
export const startAppLock = (): (() => void) => {
  if (!hasAppLock()) {
    return () => undefined;
  }
  const hidePicture = (): void => NativeAppLock?.setSecure(appLockPreference.get());
  hidePicture();
  const unsubscribe = appLockPreference.subscribe(hidePicture);
  const appState = AppState.addEventListener('change', state => (state === 'active' ? comeBack() : leave()));
  if (getLockCover() === 'locked') {
    void unlock();
  } else {
    comeBack();
  }
  return () => {
    unsubscribe();
    appState.remove();
    // The window is gone but not the process: the next one begins covered.
    leave();
  };
};
