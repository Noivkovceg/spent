import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

/**
 * Android only (Spent, stage 1): the home-screen timer. The app pushes one small JSON snapshot. The
 * widget never opens the database: a Start or Stop pressed on it is queued with its exact time, shown
 * at once, and saved by the app the next time it runs. Kotlin `bridge/TimerWidgetModule` over
 * `timer/TimerStore`. Null on iOS.
 */
/** @internal codegen — RN codegen reads this to generate NativeTimerWidgetSpec. */
export interface Spec extends TurboModule {
  /** Stores the snapshot and redraws every placed timer widget. */
  writeSnapshot(json: string): void;
  /** The presses not yet saved, oldest first, as a JSON list. */
  readActions(): string;
  /** Takes saved presses, by id, off the queue. */
  removeActions(ids: Array<string>): void;
}

export default TurboModuleRegistry.get<Spec>('NativeTimerWidget');
