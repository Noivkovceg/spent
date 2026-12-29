import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

/**
 * Android only (Spent): the home-screen widgets about plans and what is left to spend. The app writes one
 * JSON snapshot for each part. The widgets never open the database: a task ticked on one is queued, shown
 * at once, and saved by the app the next time it runs. Kotlin `bridge/BoardsModule` over
 * `boards/BoardStore`. Null on iOS.
 */
/** @internal codegen — RN codegen reads this to generate NativeBoardsSpec. */
export interface Spec extends TurboModule {
  /** Stores one part, 'plan' or 'budget', and redraws the widgets that show it. */
  write(part: string, json: string): void;
  /** The ticks on tasks not yet saved, oldest first, as a JSON list. */
  readTicks(): string;
  /** Takes saved ticks, by id, off the queue. */
  removeTicks(ids: Array<string>): void;
}

export default TurboModuleRegistry.get<Spec>('NativeBoards');
