import {createContext} from 'react';

/**
 * Whether the app is locked now (molecules/AppLock provides it): a dialog, which is a window of its own,
 * waits under the lock. A context, so that the dialogs need nothing of the lock itself.
 */
export const LockedContext = createContext(false);
