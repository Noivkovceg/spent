/** Which app was in front when, beside the day (Spent): stretches of use, their labels, and what was timed meanwhile. */
import {appSessions, appsDuring, foldApps} from '../../../src/domain/appUse';
import type {TimeScale} from '../../../src/domain/dayLayout';
import type {ScreenDay} from '../../../src/domain/screenTime';
import {daySpan, MINUTE_MS, type TimeEntryData} from '../../../src/domain/time';

const DAY = '2026-11-06' as const;
const at = (clock: string): number => new Date(`${DAY}T${clock}:00`).getTime();
const span = (from: string, to: string) => ({start: at(from), end: at(to)});
const length = (spans: ReadonlyArray<{start: number; end: number}>): number =>
  spans.reduce((sum, {start, end}) => sum + end - start, 0);
const app = (name: string, ...spans: Array<{start: number; end: number}>) => ({
  app: `com.example.${name.toLowerCase()}`,
  name,
  ms: length(spans),
  opens: spans.length,
  spans,
});
const day = (spans: ScreenDay['spans'], ...apps: ScreenDay['apps']): ScreenDay => ({
  day: DAY,
  ms: length(spans),
  unlocks: 3,
  spans,
  apps,
});
const named = (apps: ReadonlyArray<{name: string; ms: number}>) => apps.map(({name, ms}) => [name, ms / MINUTE_MS]);
const scale: TimeScale = {window: daySpan(DAY), hour: 80};

/** Chat for ten minutes, a minute's pause, a film for twenty; and Chat again at noon. */
const USED = day(
  [span('08:00', '08:10'), span('08:11', '08:31'), span('12:00', '12:05')],
  app('Film', span('08:11', '08:31')),
  app('Chat', span('08:00', '08:10'), span('12:00', '12:05')),
);

describe('the day as times the phone was picked up', () => {
  it('leaves a short pause in, counts only what was used, and names the apps, the longest first', () => {
    const [morning, noon, ...more] = appSessions(USED);
    expect(more).toEqual([]);
    expect(morning).toMatchObject({...span('08:00', '08:31'), ms: 30 * MINUTE_MS});
    expect(named(morning?.apps ?? [])).toEqual([
      ['Film', 20],
      ['Chat', 10],
    ]);
    expect(named(noon?.apps ?? [])).toEqual([['Chat', 5]]);
  });

  it('knows no apps for a day of which only the lengths were kept', () => {
    const lengths = {...USED, apps: USED.apps.map(({spans: _, ...rest}) => rest)};
    expect(appSessions(lengths).map(({ms, apps}) => [ms / MINUTE_MS, apps])).toEqual([
      [30, []],
      [5, []],
    ]);
  });
});

describe('the labels beside the day', () => {
  it('put what is close together under one, with its apps added up', () => {
    const [one, ...more] = foldApps(appSessions(USED), scale, 6 * 80);
    expect(more).toEqual([]);
    expect(one).toMatchObject({top: 640, start: at('08:00'), end: at('12:05'), ms: 35 * MINUTE_MS});
    expect(named(one?.apps ?? [])).toEqual([
      ['Film', 20],
      ['Chat', 15],
    ]);
  });

  it('leave out a glance, which is only drawn', () => {
    const glance = day([{start: at('09:00'), end: at('09:00') + 20_000}]);
    expect(foldApps(appSessions(glance), scale, 40)).toEqual([]);
  });
});

describe('the apps during what was done', () => {
  const entry = (title: string, from: string, to: string | null): TimeEntryData =>
    // What is read of an entry here.
    ({
      id: title + from,
      title,
      categoryId: null,
      startAt: at(from),
      endAt: to === null ? null : at(to),
    }) as TimeEntryData;

  it('sets each beside its own time, and what was not timed last', () => {
    const during = appsDuring(
      [USED],
      [entry('Breakfast', '08:00', '08:30'), entry('breakfast ', '11:00', '11:30')],
      at('13:00'),
    );
    expect(during.map(({key, ms, ofMs}) => [key, ms / MINUTE_MS, ofMs / MINUTE_MS])).toEqual([
      ['breakfast', 29, 60],
      [null, 6, 12 * 60],
    ]);
    expect(named(during[0]?.apps ?? [])).toEqual([
      ['Film', 19],
      ['Chat', 10],
    ]);
  });

  it('counts a running timer up to now, and leaves out what hardly had the phone in it', () => {
    const during = appsDuring(
      [USED],
      [entry('Film night', '08:11', null), entry('Shower', '08:08', '08:10')],
      at('08:21'),
    );
    expect(during.map(({title, ofMs}) => [title, ofMs / MINUTE_MS])[0]).toEqual(['Film night', 10]);
    expect(during.some(({title}) => title === 'Shower')).toBe(false);
  });

  it('says nothing without a day that is known', () => {
    expect(appsDuring([], [entry('Work', '08:00', '12:00')], at('13:00'))).toEqual([]);
  });
});
