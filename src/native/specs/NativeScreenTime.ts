import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

/**
 * Screen time (Spent), Android only: the phone's own log of which app was in front and when, which Digital
 * Wellbeing reads too (`bridge/ScreenTimeModule.kt`). The user allows it on the phone's "Usage access" page.
 * src/data/screenTime.ts is the only importer.
 */
/** @internal codegen — RN codegen reads this to generate NativeScreenTimeSpec. */
export interface Spec extends TurboModule {
  allowed(): Promise<boolean>;
  /** Opens the phone's page where it is allowed; whether it was is known only by asking again. */
  openAccess(): Promise<void>;
  /** The use since `fromMs`, as JSON: `{first, apps: [{id, name}], stretches: [[app, start, end]], unlocks: [ms]}`. */
  read(fromMs: number): Promise<string>;
  /** The icons of a JSON array of apps, as JSON: base64 PNG by app. */
  icons(ids: string): Promise<string>;
}

export default TurboModuleRegistry.get<Spec>('NativeScreenTime');
