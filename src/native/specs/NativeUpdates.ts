import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

/**
 * Updates from GitHub (Spent), Android only (`bridge/UpdatesModule.kt`, one class per flavour: the store's
 * build has none). The one native module that uses the internet. src/data/updates.ts is the only importer.
 */
/** @internal codegen — RN codegen reads this to generate NativeUpdatesSpec. */
export interface Spec extends TurboModule {
  /** 'none' where there are no updates, 'install' where one can go over this app, 'page' where it can only be shown. */
  kind(): string;
  /** The number of the newest version, "3.2.0"; empty while there is none. Rejects with 'offline' or 'answer'. */
  latest(): Promise<string>;
  /** Fetches that version's file, going on from what is there. Rejects also with 'space', 'stopped' or 'file'. */
  download(version: string): Promise<void>;
  /** How much of it there is, 0 to 1. */
  progress(): number;
  stop(): void;
  /** Hands the file to the phone's installer, which asks the user. */
  install(version: string): Promise<void>;
  /** Removes the file of the version that is running. */
  tidy(): Promise<void>;
}

export default TurboModuleRegistry.get<Spec>('NativeUpdates');
