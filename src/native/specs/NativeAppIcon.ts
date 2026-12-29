import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

/**
 * Android only (Spent): the app's mark outside the app, in the accent colour picked in it. Kotlin
 * `bridge/AppIconModule` over `AppIcon`. Null on iOS. src/data/appIcon.ts is the only importer.
 */
/** @internal codegen — RN codegen reads this to generate NativeAppIconSpec. */
export interface Spec extends TurboModule {
  /**
   * An accent's name (src/ui/accents.ts). The money widget's mark follows at once, the icon on the home
   * screen when the app next goes out of sight.
   */
  setAccent(name: string): void;
}

export default TurboModuleRegistry.get<Spec>('NativeAppIcon');
