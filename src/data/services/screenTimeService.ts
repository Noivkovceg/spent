import {Q} from '@nozbe/watermelondb';
import {database} from '../database/database';
import {ScreenDayRow} from '../database/models/ScreenDayRow';
import {readPhoneUse, screenTimeAllowed} from '../screenTime';
import {assertUserId} from './assertUserId';
import {shiftIsoDay, todayIsoDay} from '../../domain/dates';
import type {Period} from '../../domain/period';
import {
  knowsWhen,
  packApps,
  packSpans,
  screenDays,
  unpackApps,
  unpackSpans,
  type PhoneUse,
  type ScreenDay,
} from '../../domain/screenTime';
import {daySpan, MINUTE_MS} from '../../domain/time';
import type {IsoDay} from '../../domain/types';

/** Screen time, a row a day (schema v10): read from the phone when the app is looked at, kept for good. */

const rowsOf = () => database.get<ScreenDayRow>('screen_days');

const toScreenDay = (row: ScreenDayRow): ScreenDay => {
  const day = row.day as IsoDay; // written by saveScreenDays, or checked by a restore
  return {day, ms: row.ms, unlocks: row.unlocks, spans: unpackSpans(day, row.spans), apps: unpackApps(day, row.apps)};
};

/** Android keeps its log for about a week; a little more is asked for, and what it lacks is left out. */
const LOG_DAYS = 9;

/**
 * Saves days as the phone tells them, one row each. A day only grows: one read again after the log began to
 * forget it, or on another phone after a restore, never replaces a fuller one.
 * @internal Exported for tests, which have no phone to read.
 */
export const saveScreenDays = async (userId: string, days: readonly ScreenDay[]): Promise<void> => {
  assertUserId(userId, 'screen time');
  if (days.length === 0) {
    return;
  }
  await database.write(async () => {
    const known = new Map(
      (
        await rowsOf()
          .query(Q.where('user_id', userId), Q.where('day', Q.oneOf(days.map(({day}) => day))))
          .fetch()
      ).map(row => [row.day, row]),
    );
    const changes = days.flatMap(day => {
      const row = known.get(day.day);
      if (row) {
        const grew = day.ms > row.ms || day.unlocks > row.unlocks;
        const same = day.ms >= row.ms && day.unlocks >= row.unlocks;
        // Kept before it was noted which app was in front when: the phone may still know that.
        const saysMore = same && knowsWhen(day) && !knowsWhen(toScreenDay(row));
        if (!grew && !saysMore) {
          return [];
        }
      }
      const fill = (record: ScreenDayRow) => {
        record.ms = day.ms;
        record.unlocks = day.unlocks;
        record.spans = packSpans(day.day, day.spans);
        record.apps = packApps(day.day, day.apps);
      };
      return [
        row
          ? row.prepareUpdate(fill)
          : rowsOf().prepareCreate(record => {
              record.userId = userId;
              record.day = day.day;
              fill(record);
            }),
      ];
    });
    await database.batch(changes);
  });
};

/**
 * From which day on the phone is asked: the last day known was still going on when it was read, and one
 * of which only the lengths are known can still be told in full.
 */
const readFrom = async (userId: string, oldest: IsoDay, today: IsoDay): Promise<IsoDay> => {
  const known = await getScreenDays(userId, {start: oldest, next: shiftIsoDay(today, 1)});
  return (known.find(day => !knowsWhen(day)) ?? known[known.length - 1])?.day ?? oldest;
};

/** Read again no sooner than this: the pages that show it ask each time they are opened. */
const FRESH_MS = MINUTE_MS;
let readAt = 0;
let reading: Promise<void> | null = null;

const readNow = async (userId: string): Promise<void> => {
  if (!(await screenTimeAllowed())) {
    return;
  }
  const today = todayIsoDay();
  const oldest = shiftIsoDay(today, -LOG_DAYS);
  const from = await readFrom(userId, oldest, today);
  const use: PhoneUse = await readPhoneUse(daySpan(from).start);
  await saveScreenDays(userId, screenDays(use, from, today));
  readAt = Date.now();
};

/** Brings the days up to now, when the user allowed it. Two pages asking at once ask the phone once. */
export const syncScreenTime = (userId: string): Promise<void> => {
  if (reading === null && Math.abs(Date.now() - readAt) >= FRESH_MS) {
    reading = readNow(userId).finally(() => {
      reading = null;
    });
  }
  return reading ?? Promise.resolve();
};

/** The days known in a period, in order. */
export const getScreenDays = async (userId: string, period: Period): Promise<ScreenDay[]> =>
  (
    await rowsOf()
      .query(
        Q.where('user_id', userId),
        Q.where('day', Q.gte(period.start)),
        Q.where('day', Q.lt(period.next)),
        Q.sortBy('day', Q.asc),
      )
      .fetch()
  ).map(toScreenDay);

/** Whether any day was ever kept: then there is something to show even where the phone may not be asked. */
export const hasScreenDays = async (userId: string): Promise<boolean> =>
  (await rowsOf().query(Q.where('user_id', userId), Q.take(1)).fetchCount()) > 0;
