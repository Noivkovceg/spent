import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

/**
 * Android only (Spent): the home-screen stats, one JSON snapshot of the week for all four of them. The
 * widgets never open the database; what was pressed on the timer's and the habits' widgets meanwhile is
 * added on the phone. Kotlin `bridge/StatsWidgetModule` over `stats/StatsStore`. Null on iOS.
 */
/** @internal codegen — RN codegen reads this to generate NativeStatsWidgetSpec. */
export interface Spec extends TurboModule {
  /** Stores the snapshot and redraws every placed stats widget. */
  writeSnapshot(json: string): void;
}

export default TurboModuleRegistry.get<Spec>('NativeStatsWidget');
