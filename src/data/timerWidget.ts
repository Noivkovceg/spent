import NativeTimerWidget from '../native/specs/NativeTimerWidget';

/**
 * The only module that talks to the timer widget's native module (the layer rules in
 * .dependency-cruiser.cjs). Where there is none (iOS, jest) every call is a no-op.
 */

/** True where the timer widget can be drawn. */
export const hasTimerWidget = (): boolean => NativeTimerWidget !== null;

export const writeTimerSnapshot = (json: string): void => NativeTimerWidget?.writeSnapshot(json);

/** The widget's presses the app has not saved yet, as JSON. */
export const readTimerActions = (): string => NativeTimerWidget?.readActions() ?? '[]';

export const removeTimerActions = (ids: string[]): void => NativeTimerWidget?.removeActions(ids);
