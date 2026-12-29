import {z} from 'zod';
import NativeScreenTime from '../native/specs/NativeScreenTime';
import {MAX_TEXT} from '../domain/limits';
import type {PhoneUse} from '../domain/screenTime';

/**
 * The only module that talks to the screen-time native module (the layer rules in .dependency-cruiser.cjs).
 * Where there is none (iOS, jest) nothing is ever allowed.
 */

/** Whether this phone can be asked at all. */
export const hasScreenTime = (): boolean => NativeScreenTime !== null;

/** Whether the user let Spent read it, on the phone's "Usage access" page. */
export const screenTimeAllowed = async (): Promise<boolean> => (await NativeScreenTime?.allowed()) ?? false;

/** Opens that page. Whether it was allowed there is known by asking again on the way back. */
export const openScreenTimeAccess = async (): Promise<void> => NativeScreenTime?.openAccess();

const answer = z.object({
  first: z.number(),
  apps: z.array(z.object({id: z.string(), name: z.string()})),
  stretches: z.array(z.tuple([z.number(), z.number(), z.number()])),
  unlocks: z.array(z.number()),
});

/** "com.example.reader" is Reader, for an app the phone does not name. */
const nameFrom = (id: string): string => {
  const last = id.split('.').pop() ?? '';
  return last === '' ? id : last.charAt(0).toUpperCase() + last.slice(1);
};

/** Apps with a name only the phone's makers know. */
const NAMES: Readonly<Record<string, string>> = {'com.android.incallui': 'Phone'};

const nameOf = ({id, name}: {id: string; name: string}): string =>
  (NAMES[id] ?? (name.trim() || nameFrom(id))).slice(0, MAX_TEXT);

/** The phone's log since `from`. */
export const readPhoneUse = async (from: number): Promise<PhoneUse> => {
  const {first, apps, stretches, unlocks} = answer.parse(JSON.parse((await NativeScreenTime?.read(from)) ?? 'null'));
  return {
    first,
    unlocks,
    stretches: stretches.flatMap(([index, start, end]) => {
      const app = apps[index];
      return app ? [{app: app.id, name: nameOf(app), start, end}] : [];
    }),
  };
};

/** Read once while the app is open; null for an app that is no longer on the phone. */
const icons = new Map<string, string | null>();

/** The apps' own icons, ready to draw, by app. One that is gone has none. */
export const appIcons = async (apps: readonly string[]): Promise<ReadonlyMap<string, string | null>> => {
  const missing = apps.filter(app => !icons.has(app));
  if (missing.length > 0 && NativeScreenTime) {
    const found = z
      .record(z.string(), z.string())
      .parse(JSON.parse(await NativeScreenTime.icons(JSON.stringify(missing))));
    missing.forEach(app => icons.set(app, found[app] === undefined ? null : `data:image/png;base64,${found[app]}`));
  }
  return icons;
};
