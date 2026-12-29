import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

/**
 * Android only (Spent): the diary's pictures. Each is a JPEG in the app's own files, made small on its way
 * in; the app asks for no permission, because the user picks them on the phone's own page or in its camera.
 * Kotlin `bridge/PhotosModule` over `photos/`. Null on iOS. src/data/photos.ts is the only importer.
 *
 * Names are the module's own (`<uuid>.jpg`); it takes no other, so no call reaches another file.
 */
/** @internal codegen — RN codegen reads this to generate NativePhotosSpec. */
export interface Spec extends TurboModule {
  /** The phone's page of pictures, up to `max`. JSON `{photos: [{name, width, height}], failed}`; none when left. */
  pick(max: number): Promise<string>;
  /** The phone's camera, one picture. The same JSON. Rejects with `noCamera` when there is none. */
  take(): Promise<string>;
  /** Hands pictures and words to the app picked in the share sheet. */
  share(names: string[], text: string, title: string): Promise<void>;
  /** Deletes the pictures that `names` leaves out and that are older than `ageMs`. How many. */
  sweep(names: string[], ageMs: number): Promise<number>;
  /** Which of `names` have no file here. JSON array. */
  missing(names: string[]): Promise<string>;
  /** Writes one file at `path`: the backup's JSON with the pictures named. */
  pack(json: string, names: string[], path: string): Promise<void>;
  /** Reads such a file. Its JSON, the pictures waiting for `adopt`; null for any other file. */
  unpack(uri: string): Promise<string | null>;
  /** Puts the pictures of the file read last among the others. How many. */
  adopt(): Promise<number>;
  /** Encrypts the pictures not yet in the backup folder into it. How many. Rejects as NativeBackup.write does. */
  backUp(names: string[], keep: number): Promise<number>;
  /** Shows the folder picker and brings the pictures named back from it. JSON `{outcome, restored}`. */
  restore(names: string[], passphrase: string): Promise<string>;
}

export default TurboModuleRegistry.get<Spec>('NativePhotos');
