import {AppState} from 'react-native';
import NativeUpdates from '../native/specs/NativeUpdates';
import {todayIsoDay} from '../domain/dates';
import {isNewerVersion} from '../domain/versions';
import {appendErrorLog} from '../platform/errorLog';
import {getAppVersion} from '../platform/getVersion';
import {updatesAskedOnPreference, updatesAutoPreference, updatesFoundPreference} from '../platform/updatePreferences';

/**
 * A newer Spent on GitHub (Spent, 3.2): the only module that talks to the updates' native module, which is the
 * only thing in the app that uses the internet. It asks when the user says so, or once a day if they turned
 * that on; nothing else in the app may start it. One state for the whole app, so a download goes on while the
 * user looks at another page.
 */

/** Why it did not work, by the native module's own words; `failed` for anything else. */
const TROUBLES = ['offline', 'answer', 'space', 'file', 'failed'] as const;
type UpdateTrouble = (typeof TROUBLES)[number];

export type UpdateState =
  /** Not asked since the app was opened, though an earlier answer may be known. */
  | {phase: 'idle'}
  | {phase: 'asking'}
  | {phase: 'newest'}
  | {phase: 'found'; version: string}
  | {phase: 'loading'; version: string; share: number}
  | {phase: 'ready'; version: string}
  /** `version`: the download that did not work; none when it was the question. */
  | {phase: 'trouble'; why: UpdateTrouble; version: string | null};

/** Whether this app looks for updates at all, and whether one can be installed over it. */
export const updatesHere = (): 'none' | 'page' | 'install' => {
  const kind = NativeUpdates?.kind();
  return kind === 'install' || kind === 'page' ? kind : 'none';
};

/** What an earlier answer said, while it still is newer than this app. */
const known = (): UpdateState => {
  const version = updatesFoundPreference.get();
  return version !== null && isNewerVersion(version, getAppVersion()) ? {phase: 'found', version} : {phase: 'idle'};
};

let state: UpdateState | null = null;
const listeners = new Set<() => void>();

export const getUpdateState = (): UpdateState => (state ??= known());

export const subscribeUpdateState = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const tell = (next: UpdateState): void => {
  state = next;
  listeners.forEach(listener => listener());
};

const codeOf = (error: unknown): string =>
  typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : 'failed';

const troubleOf = (error: unknown): UpdateTrouble => {
  const why = TROUBLES.find(one => one === codeOf(error)) ?? 'failed';
  if (why !== 'offline') {
    appendErrorLog(error, false); // having no internet is nobody's mistake
  }
  return why;
};

const isBusy = (): boolean => ['asking', 'loading'].includes(getUpdateState().phase);

/** Asks GitHub for the newest version. `quietly`: on its own, so a failure is not said. */
const ask = async (quietly: boolean): Promise<void> => {
  if (!NativeUpdates || isBusy()) {
    return;
  }
  const before = getUpdateState();
  if (!quietly) {
    tell({phase: 'asking'});
  }
  try {
    const version = await NativeUpdates.latest();
    updatesAskedOnPreference.set(todayIsoDay());
    updatesFoundPreference.set(version || null);
    // A quiet question may be overtaken by what the user pressed meanwhile.
    if (!quietly || !isBusy()) {
      const now = known();
      const stays = before.phase === 'ready' && now.phase === 'found' && now.version === before.version;
      tell(stays ? before : now.phase === 'found' ? now : {phase: 'newest'});
    }
  } catch (error) {
    const why = troubleOf(error);
    if (!quietly) {
      tell({phase: 'trouble', why, version: null});
    }
  }
};

export const askForUpdate = (): Promise<void> => ask(false);

/** Hands the downloaded file to the phone's installer, which asks the user. */
export const installUpdate = async (): Promise<void> => {
  const now = getUpdateState();
  if (now.phase !== 'ready') {
    return;
  }
  try {
    await NativeUpdates?.install(now.version);
  } catch (error) {
    // The cache may have been emptied meanwhile: the way forward is to download it again.
    tell({phase: 'trouble', why: troubleOf(error), version: now.version});
  }
};

/** How often the page hears how far a download is. */
const TELL_EVERY_MS = 300;

/** Downloads `version`, going on from what is there, and opens the installer if the app is still in front. */
export const downloadUpdate = async (version: string): Promise<void> => {
  if (!NativeUpdates || isBusy()) {
    return;
  }
  const module = NativeUpdates;
  tell({phase: 'loading', version, share: 0});
  const following = setInterval(() => tell({phase: 'loading', version, share: module.progress()}), TELL_EVERY_MS);
  try {
    await module.download(version);
    clearInterval(following);
    tell({phase: 'ready', version});
    if (AppState.currentState === 'active') {
      await installUpdate();
    }
  } catch (error) {
    clearInterval(following);
    tell(codeOf(error) === 'stopped' ? {phase: 'found', version} : {phase: 'trouble', why: troubleOf(error), version});
  }
};

/** Ends the download; what came so far is kept for the next time. */
export const stopUpdate = (): void => NativeUpdates?.stop();

/** Starts the daily look, if the user turned it on; returns the stop function. */
export const startUpdates = (): (() => void) => {
  if (updatesHere() === 'none') {
    return () => undefined;
  }
  const look = (): void => {
    if (updatesAutoPreference.get() && updatesAskedOnPreference.get() !== todayIsoDay()) {
      void ask(true);
    }
  };
  NativeUpdates?.tidy().catch((error: unknown) => appendErrorLog(error, false));
  look();
  const unsubscribe = updatesAutoPreference.subscribe(look);
  const back = AppState.addEventListener('change', next => {
    if (next === 'active') {
      look();
    }
  });
  return () => {
    unsubscribe();
    back.remove();
  };
};
