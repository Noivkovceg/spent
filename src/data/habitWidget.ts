import NativeHabitWidget from '../native/specs/NativeHabitWidget';

/**
 * The only module that talks to the habits widget's native module (the layer rules in
 * .dependency-cruiser.cjs). Where there is none (iOS, jest) every call is a no-op.
 */

/** True where the habits widget can be drawn. */
export const hasHabitWidget = (): boolean => NativeHabitWidget !== null;

export const writeHabitSnapshot = (json: string): void => NativeHabitWidget?.writeSnapshot(json);

/** What was pressed on the widget, or on a reminder's Done, that the app has not saved yet, as JSON. */
export const readHabitActions = (): string => NativeHabitWidget?.readActions() ?? '[]';

export const removeHabitActions = (ids: string[]): void => NativeHabitWidget?.removeActions(ids);
