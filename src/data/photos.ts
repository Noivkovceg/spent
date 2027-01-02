import {z} from 'zod';
import NativePhotos from '../native/specs/NativePhotos';
import {PHOTO_NAME, type DiaryPhoto} from '../domain/diary';

/**
 * The pictures of the diary and of receipts (Spent): files beside the database, which keeps only their names. The only module
 * that talks to the native one (.dependency-cruiser.cjs); without it (iOS, jest) there are none to add,
 * and nothing to clear away or to back up.
 */

const photoSchema = z.object({
  name: z.string().regex(PHOTO_NAME),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
const takenSchema = z.object({photos: z.array(photoSchema), failed: z.number().int().nonnegative()});
const restoredSchema = z.object({
  outcome: z.enum(['done', 'cancelled']),
  restored: z.number().int().nonnegative(),
});

/** Pictures that came in, and how many of those chosen could not be read. */
export interface TakenPhotos {
  photos: DiaryPhoto[];
  failed: number;
}

const NONE: TakenPhotos = {photos: [], failed: 0};

export const hasPhotos = (): boolean => NativePhotos !== null;

const taken = (answer: string): TakenPhotos => takenSchema.parse(JSON.parse(answer));

/** The phone's own page of pictures, up to `room` of them; none when it is left. */
export const pickPhotos = async (room: number): Promise<TakenPhotos> =>
  NativePhotos ? taken(await NativePhotos.pick(room)) : NONE;

/** One picture from the phone's camera; none when it is left. */
export const takePhoto = async (): Promise<TakenPhotos> => (NativePhotos ? taken(await NativePhotos.take()) : NONE);

/** Hands pictures, with words, to the app the user picks. */
export const sharePhotos = async (names: readonly string[], text: string, title: string): Promise<void> => {
  await NativePhotos?.share([...names], text, title);
};

/** Deletes the pictures `kept` leaves out, once they are `ageMs` old. */
export const clearPhotos = async (kept: readonly string[], ageMs: number): Promise<void> => {
  await NativePhotos?.sweep([...kept], ageMs);
};

/** Which of the pictures named have no file on this phone. */
export const missingPhotos = async (names: readonly string[]): Promise<string[]> =>
  NativePhotos && names.length > 0
    ? z.array(z.string()).parse(JSON.parse(await NativePhotos.missing([...names])))
    : [...names];

/** One file at `path` with the backup's JSON and the pictures it names. */
export const packWithPhotos = async (json: string, names: readonly string[], path: string): Promise<void> => {
  if (!NativePhotos) {
    throw new Error('photos: there are none here');
  }
  await NativePhotos.pack(json, [...names], path);
};

/** The JSON of a backup with pictures, which wait for `adoptPhotos`; null for any other file. */
export const unpackWithPhotos = async (uri: string): Promise<string | null> =>
  NativePhotos ? NativePhotos.unpack(uri) : null;

/** Puts the pictures of the file read last beside the others. */
export const adoptPhotos = async (): Promise<void> => {
  await NativePhotos?.adopt();
};

/** Encrypts the pictures that are new into the folder of the automatic backup. */
export const backUpPhotos = async (names: readonly string[], keepDays: number): Promise<void> => {
  await NativePhotos?.backUp([...names], keepDays);
};

/** Lets the user show the folder an automatic backup lies in, and brings its pictures back; null when they left. */
export const restorePhotos = async (names: readonly string[], passphrase: string): Promise<number | null> => {
  if (!NativePhotos) {
    return null;
  }
  const {outcome, restored} = restoredSchema.parse(JSON.parse(await NativePhotos.restore([...names], passphrase)));
  return outcome === 'done' ? restored : null;
};
