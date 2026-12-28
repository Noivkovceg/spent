import {AppState} from 'react-native';

export interface Settled {
  /** Something changed: the work runs once nothing more has for a moment. */
  ask: () => void;
  stop: () => void;
}

/**
 * Work that follows changes, once they have settled. Timers do not run once the app is out of sight, so
 * what is waiting then runs at once, and so does anything asked for meanwhile. `onReturn` runs each time
 * the app comes back.
 */
export const whenSettled = (work: () => void, quietMs: number, onReturn?: () => void): Settled => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let away = false;
  const cancel = (): void => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
  const runNow = (): void => {
    cancel();
    work();
  };
  const appState = AppState.addEventListener('change', state => {
    away = state !== 'active';
    if (!away) {
      onReturn?.();
    } else if (timer) {
      runNow();
    }
  });
  return {
    ask: () => {
      if (away) {
        runNow();
        return;
      }
      cancel();
      timer = setTimeout(runNow, quietMs);
    },
    stop: () => {
      cancel();
      appState.remove();
    },
  };
};
