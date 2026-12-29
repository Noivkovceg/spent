import NativeStatsWidget from '../native/specs/NativeStatsWidget';

/**
 * The only module that talks to the stats widgets' native module (the layer rules in
 * .dependency-cruiser.cjs). Where there is none (iOS, jest) every call is a no-op.
 */

/** True where the stats widgets can be drawn. */
export const hasStatsWidget = (): boolean => NativeStatsWidget !== null;

export const writeStatsSnapshot = (json: string): void => NativeStatsWidget?.writeSnapshot(json);
