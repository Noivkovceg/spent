/** Screen time (Spent): the phone's log told as days, and what a week or a month of them says. */
import {shiftIsoDay} from '../../../src/domain/dates';
import {
  packApps,
  packSpans,
  screenDays,
  screenPerDay,
  screenReport,
  unpackApps,
  unpackSpans,
  type PhoneUse,
  type ScreenDay,
} from '../../../src/domain/screenTime';
import {HOUR_MS, MINUTE_MS, type TimeEntryData} from '../../../src/domain/time';
import type {IsoDay} from '../../../src/domain/types';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}`).getTime();
const TODAY: IsoDay = '2026-11-18';
const chat = {app: 'com.example.chat', name: 'Chat'};
const video = {app: 'com.example.video', name: 'Video'};
const use = (over: Partial<PhoneUse>): PhoneUse => ({
  first: at('2026-11-01', '00:00:00'),
  stretches: [],
  unlocks: [],
  ...over,
});

describe('the log as days', () => {
  it('counts each app, how often it was turned to, and when the phone was in use', () => {
    const [day] = screenDays(
      use({
        stretches: [
          {...chat, start: at(TODAY, '08:00:00'), end: at(TODAY, '08:10:00')},
          {...video, start: at(TODAY, '08:10:02'), end: at(TODAY, '08:30:02')},
          // Back within a minute of having left the video: no new visit to it, and none was made elsewhere.
          {...video, start: at(TODAY, '08:30:40'), end: at(TODAY, '08:31:40')},
          {...chat, start: at(TODAY, '12:00:00'), end: at(TODAY, '12:05:00')},
        ],
        unlocks: [at('2026-11-17', '23:59:00'), at(TODAY, '07:59:58'), at(TODAY, '11:59:00')],
      }),
      TODAY,
      TODAY,
    );
    expect(day).toEqual({
      day: TODAY,
      ms: 36 * MINUTE_MS,
      unlocks: 2,
      spans: [
        {start: at(TODAY, '08:00:00'), end: at(TODAY, '08:30:02')},
        {start: at(TODAY, '08:30:40'), end: at(TODAY, '08:31:40')},
        {start: at(TODAY, '12:00:00'), end: at(TODAY, '12:05:00')},
      ],
      apps: [
        {...video, ms: 21 * MINUTE_MS, opens: 1},
        {...chat, ms: 15 * MINUTE_MS, opens: 2},
      ],
    });
  });

  it('splits what went on over midnight, and counts it as opened on the day it was opened', () => {
    const days = screenDays(
      use({stretches: [{...video, start: at('2026-11-17', '23:30:00'), end: at(TODAY, '00:15:00')}]}),
      '2026-11-17',
      TODAY,
    );
    expect(days.map(({ms, apps}) => [ms / MINUTE_MS, apps[0]?.opens])).toEqual([
      [30, 1],
      [15, 0],
    ]);
  });

  it('leaves an app glanced at out of the list, not out of the total', () => {
    const [day] = screenDays(
      use({stretches: [{...chat, start: at(TODAY, '08:00:00'), end: at(TODAY, '08:00:04')}]}),
      TODAY,
      TODAY,
    );
    expect([day?.ms, day?.apps]).toEqual([4000, []]);
  });

  it('leaves out a day the phone had begun to forget, never today', () => {
    const log = use({first: at('2026-11-16', '09:00:00')});
    expect(screenDays(log, '2026-11-14', TODAY).map(({day}) => day)).toEqual(['2026-11-17', TODAY]);
    expect(screenDays(use({first: at(TODAY, '09:00:00')}), '2026-11-14', TODAY).map(({day}) => day)).toEqual([TODAY]);
    expect(screenDays(use({first: 0}), '2026-11-14', TODAY)).toEqual([]);
  });
});

describe('how a day is kept', () => {
  it('comes back as it was', () => {
    const spans = [
      {start: at(TODAY, '00:00:00'), end: at(TODAY, '00:15:30')},
      {start: at(TODAY, '23:00:00'), end: at(TODAY, '23:59:59')},
    ];
    expect(packSpans(TODAY, spans)).toBe('0-930,82800-86399');
    expect(unpackSpans(TODAY, packSpans(TODAY, spans))).toEqual(spans);
    const apps = [{...chat, name: 'Chat, "two"', ms: 90_000, opens: 2}];
    expect(unpackApps(packApps(apps))).toEqual(apps);
  });

  it('reads nothing out of words that are not its own', () => {
    expect(unpackSpans(TODAY, '')).toEqual([]);
    expect(unpackSpans(TODAY, '10-5,x-y,7')).toEqual([]);
    expect(unpackApps('')).toEqual([]);
    expect(unpackApps('{"a":1}')).toEqual([]);
    expect(unpackApps('[["a"],["b","B",1,2]]')).toEqual([{app: 'b', name: 'B', ms: 1, opens: 2}]);
  });
});

const day = (date: string, minutes: number, over: Partial<ScreenDay> = {}): ScreenDay => ({
  day: date as IsoDay, // the literals below are days
  ms: minutes * MINUTE_MS,
  unlocks: 10,
  spans: [],
  apps: [{...chat, ms: minutes * MINUTE_MS, opens: 4}],
  ...over,
});

describe('an average day', () => {
  it('is of whole days, and of today only while there is no other', () => {
    expect(screenPerDay([day('2026-11-16', 60), day('2026-11-17', 120), day(TODAY, 5)], '', TODAY)).toBe(
      90 * MINUTE_MS,
    );
    expect(screenPerDay([day(TODAY, 5)], '', TODAY)).toBe(5 * MINUTE_MS);
    expect(screenPerDay([], '', TODAY)).toBeNull();
  });

  it('is of one app by its name, a day without it counted as none', () => {
    const days = [day('2026-11-16', 60), day('2026-11-17', 0, {apps: []})];
    expect(screenPerDay(days, ' chat ', TODAY)).toBe(30 * MINUTE_MS);
    expect(screenPerDay(days, 'Maps', TODAY)).toBe(0);
  });
});

describe('a week of it', () => {
  const WEEK = Array.from({length: 7}, (_, index) => shiftIsoDay('2026-11-16', index));
  const before = ['2026-11-09', '2026-11-10', '2026-11-11'].map(date => day(date, 100));
  const entry = (title: string, from: string, to: string): TimeEntryData =>
    // What the report reads of an entry.
    ({
      id: title + from,
      title,
      categoryId: null,
      startAt: at('2026-11-16', from),
      endAt: at('2026-11-16', to),
    }) as TimeEntryData;

  it('draws every day, adds up the apps, and says when in the day', () => {
    const days = [
      day('2026-11-16', 60, {
        spans: [{start: at('2026-11-16', '08:00:00'), end: at('2026-11-16', '09:00:00')}],
        apps: [
          {...video, ms: 40 * MINUTE_MS, opens: 1},
          {...chat, ms: 20 * MINUTE_MS, opens: 5},
        ],
      }),
      day('2026-11-17', 30, {unlocks: 21}),
    ];
    const report = screenReport({days, before, entries: []}, WEEK, TODAY, at(TODAY, '09:00:00'));
    expect(report.days.map(({ms}) => ms / MINUTE_MS)).toEqual([60, 30, 0, 0, 0, 0, 0]);
    expect(report.perDayMs).toBe(45 * MINUTE_MS);
    expect(report.unlocksPerDay).toBe(16);
    expect(report.apps.map(({name, ms, opens}) => [name, ms / MINUTE_MS, opens])).toEqual([
      ['Chat', 50, 9],
      ['Video', 40, 1],
    ]);
    expect(report.hours[8]).toBe(HOUR_MS);
    // Two whole days are too few to set beside another week.
    expect(report.beforePerDayMs).toBeNull();
  });

  it('sets a week beside the one before once three days of each are known', () => {
    const later: IsoDay = '2026-11-19';
    const days = ['2026-11-16', '2026-11-17', TODAY].map(date => day(date, 80));
    expect(screenReport({days, before, entries: []}, WEEK, later, at(later, '09:00:00')).beforePerDayMs).toBe(
      100 * MINUTE_MS,
    );
    expect(
      screenReport({days, before: before.slice(1), entries: []}, WEEK, later, at(later, '09:00:00')).beforePerDayMs,
    ).toBeNull();
  });

  it('says how long the phone was in use while something was timed', () => {
    const days = [
      day('2026-11-16', 90, {
        spans: [
          {start: at('2026-11-16', '09:30:00'), end: at('2026-11-16', '10:30:00')},
          {start: at('2026-11-16', '20:00:00'), end: at('2026-11-16', '20:30:00')},
        ],
      }),
    ];
    const entries = [
      entry('Study', '09:00:00', '10:00:00'),
      // Timed twice at once is still one hour of it.
      entry('study', '09:15:00', '10:00:00'),
      entry('Work', '10:00:00', '12:00:00'),
      entry('Walk', '19:00:00', '20:02:00'),
      entry('', '20:00:00', '21:00:00'),
    ];
    const report = screenReport({days, before: [], entries}, WEEK, TODAY, at(TODAY, '09:00:00'));
    expect(report.during).toEqual([
      {title: 'study', categoryId: null, ms: 30 * MINUTE_MS, ofMs: HOUR_MS},
      {title: 'Work', categoryId: null, ms: 30 * MINUTE_MS, ofMs: 2 * HOUR_MS},
    ]);
  });

  it('is empty when nothing is known', () => {
    const report = screenReport({days: [], before: [], entries: []}, WEEK, TODAY, 0);
    expect([report.perDayMs, report.unlocksPerDay, report.apps, report.hours.length]).toEqual([0, 0, [], 24]);
  });
});
