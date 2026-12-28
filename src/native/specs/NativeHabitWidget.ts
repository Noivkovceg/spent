import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

/**
 * Android only (Spent, stage 3): the home-screen habits. The app pushes one small JSON snapshot of the
 * day. The widget never opens the database: a tick made on it, or with Done on a habit's reminder, is
 * queued, shown at once, and saved by the app the next time it runs. Kotlin `bridge/HabitWidgetModule`
 * over `habits/HabitStore`. Null on iOS.
 */
/** @internal codegen — RN codegen reads this to generate NativeHabitWidgetSpec. */
export interface Spec extends TurboModule {
  /** Stores the snapshot and redraws every placed habits widget. */
  writeSnapshot(json: string): void;
  /** The presses not yet saved, oldest first, as a JSON list. */
  readActions(): string;
  /** Takes saved presses, by id, off the queue. */
  removeActions(ids: Array<string>): void;
}

export default TurboModuleRegistry.get<Spec>('NativeHabitWidget');
