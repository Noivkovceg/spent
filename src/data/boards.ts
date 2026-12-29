import NativeBoards from '../native/specs/NativeBoards';

/**
 * The only module that talks to the native module of the widgets about plans and the budget (the layer
 * rules in .dependency-cruiser.cjs). Where there is none (iOS, jest) every call is a no-op.
 */

/** True where those widgets can be drawn. */
export const hasBoards = (): boolean => NativeBoards !== null;

export const writeBoard = (part: 'plan' | 'budget', json: string): void => NativeBoards?.write(part, json);

/** The tasks ticked on the home screen that the app has not saved yet, as JSON. */
export const readTaskTicks = (): string => NativeBoards?.readTicks() ?? '[]';

export const removeTaskTicks = (ids: string[]): void => NativeBoards?.removeTicks(ids);
