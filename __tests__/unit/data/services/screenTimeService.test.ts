/** Screen time kept a row a day (schema v10), on a real (LokiJS) database; the phone's answers are made up. */
import {database} from '../../../../src/data/database/database';
import * as phone from '../../../../src/data/screenTime';
import {
  getScreenDays,
  hasScreenDays,
  saveScreenDays,
  syncScreenTime,
} from '../../../../src/data/services/screenTimeService';
import type {ScreenDay} from '../../../../src/domain/screenTime';
import {daySpan, MINUTE_MS} from '../../../../src/domain/time';
import type {IsoDay} from '../../../../src/domain/types';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const NOVEMBER = {start: '2026-11-01', next: '2026-12-01'} as const;
const chat = {app: 'com.example.chat', name: 'Chat'};
const day = (date: IsoDay, minutes: number, unlocks = 5): ScreenDay => ({
  day: date,
  ms: minutes * MINUTE_MS,
  unlocks,
  spans: [{start: daySpan(date).start, end: daySpan(date).start + minutes * MINUTE_MS}],
  apps: [{...chat, ms: minutes * MINUTE_MS, opens: 2}],
});

let allowed: jest.SpyInstance;
let read: jest.SpyInstance;
/** Each test begins a day later than the one before: what was read a moment ago is not read again. */
let today = 9;
const clock = () => `2026-11-${String(today).padStart(2, '0')}` as IsoDay; // two digits of a day in November
beforeEach(async () => {
  today += 1;
  jest.useFakeTimers({now: at(clock(), '12:00'), advanceTimers: true});
  allowed = jest.spyOn(phone, 'screenTimeAllowed').mockResolvedValue(true);
  read = jest.spyOn(phone, 'readPhoneUse').mockResolvedValue({first: 0, stretches: [], unlocks: []});
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('keeps a day as it was read, in order, each user their own', async () => {
  expect(await hasScreenDays('u1')).toBe(false);
  await saveScreenDays('u1', [day('2026-11-03', 20), day('2026-11-02', 10)]);
  await saveScreenDays('u2', [day('2026-11-02', 99)]);
  expect(await getScreenDays('u1', NOVEMBER)).toEqual([day('2026-11-02', 10), day('2026-11-03', 20)]);
  expect(await getScreenDays('u1', {start: '2026-11-03', next: '2026-11-04'})).toHaveLength(1);
  expect(await hasScreenDays('u1')).toBe(true);
});

it('lets a day grow and never shrink: the phone forgets, and another phone knows other days', async () => {
  await saveScreenDays('u1', [day('2026-11-02', 10)]);
  await saveScreenDays('u1', [day('2026-11-02', 30, 6)]);
  await saveScreenDays('u1', [day('2026-11-02', 5, 9)]);
  await saveScreenDays('u1', [day('2026-11-02', 30, 6)]);
  expect(await getScreenDays('u1', NOVEMBER)).toEqual([day('2026-11-02', 30, 6)]);
});

it('asks the phone for nothing until it is allowed', async () => {
  allowed.mockResolvedValue(false);
  await syncScreenTime('u1');
  expect(read).not.toHaveBeenCalled();
});

it('reads what the phone still knows the first time, then from the last day on; not twice in a minute', async () => {
  const now = clock();
  read.mockResolvedValue({
    first: at('2026-11-01', '00:00'),
    stretches: [{...chat, start: at(now, '09:00'), end: at(now, '09:20')}],
    unlocks: [at(now, '08:59')],
  });
  await Promise.all([syncScreenTime('u1'), syncScreenTime('u1')]);
  expect(read).toHaveBeenCalledTimes(1);
  expect(read).toHaveBeenLastCalledWith(daySpan('2026-11-01').start + (today - 10) * 86_400_000);
  expect((await getScreenDays('u1', NOVEMBER)).at(-1)).toMatchObject({day: now, ms: 20 * MINUTE_MS, unlocks: 1});
  await syncScreenTime('u1');
  expect(read).toHaveBeenCalledTimes(1);
  jest.setSystemTime(at(now, '12:02'));
  await syncScreenTime('u1');
  expect(read).toHaveBeenLastCalledWith(daySpan(now).start);
});

it('a reading that failed is tried again at the next look', async () => {
  read.mockRejectedValueOnce(new Error('failed'));
  await expect(syncScreenTime('u1')).rejects.toThrow('failed');
  await syncScreenTime('u1');
  expect(read).toHaveBeenCalledTimes(2);
});
