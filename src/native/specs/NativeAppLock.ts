import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

/**
 * Android only (Spent): the app lock's reach into the phone. The system asks for its own lock and checks
 * it; the app hears only how it went. Kotlin `bridge/AppLockModule` over `AppWindow`. Null on iOS.
 * src/data/appLock.ts is the only importer.
 */
/** @internal codegen — RN codegen reads this to generate NativeAppLockSpec. */
export interface Spec extends TurboModule {
  /**
   * Asks for the phone's lock over the app's own window: 'passed' | 'dismissed' | 'noScreenLock' |
   * 'failed'. A newer question ends an older one as 'dismissed'.
   */
  ask(title: string): Promise<string>;
  /** How long the app's own window was out of sight before it last came back, told once (then 0); below 0 while it still is. */
  takeAwayMs(): number;
  /** Keeps the app's picture out of the recent apps and out of screenshots, or lets it back in. */
  setSecure(on: boolean): void;
}

export default TurboModuleRegistry.get<Spec>('NativeAppLock');
