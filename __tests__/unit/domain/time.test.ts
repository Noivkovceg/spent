/**
 * The arithmetic of time (Spent, stage 1). The rules worth a test: a minute is never counted twice in a
 * day's total, time over midnight goes to both days, a running timer counts up to now, and a task list
 * keeps the user's order inside a day.
 */
import {
  gapsIn,
  arrangeTasks,
  canGoOn,
  clockOf,
  coveredMs,
  coveredPerDay,
  coveredPerHour,
  daySpan,
  durationOf,
  entryAt,
  hoursAndMinutes,
  isSameThing,
  justStopped,
  HOUR_MS,
  MINUTE_MS,
  overlapMs,
  PLAIN_TASK_PLAN,
  totalsBy,
  type TaskData,
  type TimeEntryData,
} from '../../../src/domain/time';

const at = (clock: string, day = 5): number => {
  const [hours = 0, minutes = 0] = clock.split(':').map(Number);
  return new Date(2026, 9, day, hours, minutes).getTime();
};
const span = (from: string, to: string) => ({start: at(from), end: at(to)});
const entry = (id: string, from: string, to: string | null) => ({
  id,
  startAt: at(from),
  endAt: to === null ? null : at(to),
});
const DAY = '2026-10-05';

describe('one entry', () => {
  it('lasts from its start to its end, and up to now while it runs', () => {
    expect(durationOf(entry('a', '9:00', '10:30'), at('23:00'))).toBe(90 * MINUTE_MS);
    expect(durationOf(entry('a', '9:00', null), at('9:20'))).toBe(20 * MINUTE_MS);
  });

  it('is never less than nothing, when the clock was set back', () => {
    expect(durationOf(entry('a', '9:00', null), at('8:00'))).toBe(0);
  });
});

describe('going on with what was stopped', () => {
  const did = (id: string, from: string, to: string | null, over: Partial<TimeEntryData> = {}): TimeEntryData => ({
    ...entry(id, from, to),
    userId: 'u1',
    taskId: null,
    title: id,
    categoryId: null,
    ...over,
  });

  it('is for this day and the night before, and for what is over', () => {
    expect(canGoOn(entry('a', '9:00', '10:00'), at('20:00'))).toBe(true);
    expect(canGoOn(entry('a', '9:00', '10:00'), at('9:01', 6))).toBe(false);
    expect(canGoOn(entry('a', '9:00', null), at('10:00'))).toBe(false);
  });

  it('two are one thing by their task, or by their words; two with no name never are', () => {
    const thing = (title: string, taskId: string | null = null) => ({title, taskId});
    expect(isSameThing(thing('Walk'), thing(' walk'))).toBe(true);
    expect(isSameThing(thing('Walk', 't1'), thing('Walk'))).toBe(true);
    expect(isSameThing(thing('Walk', 't1'), thing('Walk', 't2'))).toBe(false);
    expect(isSameThing(thing('Walk', 't1'), thing('Stroll', 't1'))).toBe(true);
    expect(isSameThing(thing(''), thing(''))).toBe(false);
  });

  it('offers the last one stopped while it is fresh, unless it goes on already', () => {
    const tea = did('Tea', '9:00', '9:10');
    const walk = did('Walk', '9:00', '9:20');
    expect(justStopped([walk, tea], at('9:21'))).toEqual(walk);
    expect(justStopped([walk, tea], at('9:20') + 15 * MINUTE_MS)).toBeNull();
    expect(justStopped([walk, tea, did('walk', '9:21', null)], at('9:22'))).toBeNull();
    expect(justStopped([walk, did('Call', '9:21', null)], at('9:22'))).toEqual(walk);
    expect(justStopped([], at('9:22'))).toBeNull();
  });
});

describe('time covered', () => {
  it('counts two things done at once as the time that passed, once', () => {
    expect(coveredMs([span('9:00', '12:00'), span('10:00', '10:30')])).toBe(3 * HOUR_MS);
    expect(coveredMs([span('9:00', '11:00'), span('10:00', '12:00')])).toBe(3 * HOUR_MS);
  });

  it('adds up what lies apart, in any order, and leaves the spans it was given alone', () => {
    const spans = [span('14:00', '15:00'), span('9:00', '10:00'), span('9:30', '11:00')];
    const before = JSON.stringify(spans);
    expect(coveredMs(spans)).toBe(3 * HOUR_MS);
    expect(JSON.stringify(spans)).toBe(before);
  });

  it('gives each day its own share of an entry over midnight', () => {
    const night = {startAt: at('23:00', 5), endAt: at('1:30', 6)};
    expect(coveredPerDay([night], ['2026-10-05', '2026-10-06', '2026-10-07'], at('12:00', 7))).toEqual([
      HOUR_MS,
      1.5 * HOUR_MS,
      0,
    ]);
  });

  it('puts each part of an entry in its own hour of the day', () => {
    const hours = coveredPerHour(
      [entry('a', '9:45', '11:15'), entry('b', '10:00', '10:10')],
      daySpan(DAY),
      at('23:00'),
    );
    expect(hours).toHaveLength(24);
    expect(hours.slice(9, 12)).toEqual([15 * MINUTE_MS, HOUR_MS, 15 * MINUTE_MS]);
    expect(hours.reduce((sum, ms) => sum + ms, 0)).toBe(90 * MINUTE_MS);
  });
});

it('spans that only touch share nothing', () => {
  expect(overlapMs(span('9:00', '10:00'), span('10:00', '11:00'))).toBe(0);
  expect(overlapMs(span('9:00', '10:30'), span('10:00', '11:00'))).toBe(30 * MINUTE_MS);
});

it('totals give each group its own time in full, the longest first, and skip what lies outside', () => {
  const entries = [
    {...entry('a', '9:00', '12:00'), key: 'work'},
    {...entry('b', '10:00', '10:30'), key: 'call'},
    {...entry('c', '13:00', '14:00'), key: 'work'},
    {startAt: at('9:00', 4), endAt: at('10:00', 4), key: 'yesterday'},
  ];
  expect(totalsBy(entries, one => one.key, daySpan(DAY), at('23:00'))).toEqual([
    {key: 'work', ms: 4 * HOUR_MS, count: 2},
    {key: 'call', ms: 30 * MINUTE_MS, count: 1},
  ]);
});

describe('what was going on at a moment', () => {
  const work = entry('work', '9:00', '17:00');
  const call = entry('call', '11:00', '11:30');

  it('is the one started last of those that hold it', () => {
    expect(entryAt([work, call], at('11:10'))?.id).toBe('call');
    expect(entryAt([call, work], at('12:00'))?.id).toBe('work');
  });

  it('is nothing outside them, and an end is not part of its entry', () => {
    expect(entryAt([work, call], at('17:00'))).toBeNull();
    expect(entryAt([], at('12:00'))).toBeNull();
  });

  it('is a running one from the second it started: a payment is kept to the second', () => {
    const running = {id: 'now', startAt: at('12:00') + 700, endAt: null};
    expect(entryAt([running], at('12:00'))?.id).toBe('now');
    expect(entryAt([running], at('11:59'))).toBeNull();
  });
});

it('says a length in hours and whole minutes', () => {
  expect(hoursAndMinutes(0)).toEqual({hours: 0, minutes: 0});
  expect(hoursAndMinutes(59.6 * MINUTE_MS)).toEqual({hours: 1, minutes: 0});
  expect(hoursAndMinutes(125 * MINUTE_MS)).toEqual({hours: 2, minutes: 5});
  expect(hoursAndMinutes(-5)).toEqual({hours: 0, minutes: 0});
});

it('shows a clock with hours only once there are some', () => {
  expect(clockOf(4_000)).toBe('0:04');
  expect(clockOf(4 * MINUTE_MS + 7_000)).toBe('4:07');
  expect(clockOf(HOUR_MS + 4 * MINUTE_MS + 7_999)).toBe('1:04:07');
  expect(clockOf(-1)).toBe('0:00');
});

describe('the task list', () => {
  const task = (id: string, over: Partial<TaskData> = {}): TaskData => ({
    id,
    userId: 'u1',
    title: id,
    note: '',
    categoryId: null,
    plannedDay: null,
    doneAt: null,
    sortOrder: 0,
    ...PLAIN_TASK_PLAN,
    ...over,
  });

  it('puts what is late first, then today, then any day; later days wait, and done ones follow', () => {
    const {now, later, done} = arrangeTasks(
      [
        task('any'),
        task('today', {plannedDay: DAY}),
        task('friday', {plannedDay: '2026-10-09'}),
        task('late', {plannedDay: '2026-10-01'}),
        task('tomorrow', {plannedDay: '2026-10-06'}),
        task('done first', {doneAt: 1}),
        task('done last', {doneAt: 2, plannedDay: '2026-10-09'}),
      ],
      DAY,
    );
    expect(now.map(one => one.id)).toEqual(['late', 'today', 'any']);
    expect(later.map(one => one.id)).toEqual(['tomorrow', 'friday']);
    expect(done.map(one => one.id)).toEqual(['done last', 'done first']);
  });

  it("keeps the user's own order inside a day", () => {
    const {now} = arrangeTasks([task('second', {sortOrder: 2}), task('first', {sortOrder: 1})], DAY);
    expect(now.map(one => one.id)).toEqual(['first', 'second']);
  });
});

describe('what nothing was recorded for', () => {
  const did = (from: string, to: string) => ({startAt: at(from), endAt: at(to)});

  it('between the first thing and now, not the night before it, nor a few minutes', () => {
    const entries = [did('09:00', '10:00'), did('10:10', '11:00'), did('12:00', '13:00')];
    expect(gapsIn(DAY, entries, at('14:00'))).toEqual([span('11:00', '12:00'), span('13:00', '14:00')]);
  });

  it('on a day gone by, only between two things', () => {
    const entries = [did('12:00', '13:00'), did('09:00', '10:00')];
    expect(gapsIn(DAY, entries, at('09:00', 6))).toEqual([span('10:00', '12:00')]);
  });

  it('a timer still going leaves none after it, and a day with nothing has none', () => {
    expect(gapsIn(DAY, [{startAt: at('09:00'), endAt: null}], at('14:00'))).toEqual([]);
    expect(gapsIn(DAY, [], at('14:00'))).toEqual([]);
  });

  it('time known some other way is not a gap', () => {
    const entries = [did('09:00', '10:00'), did('18:00', '19:00')];
    const work = span('10:00', '17:30');
    expect(gapsIn(DAY, entries, at('19:00'), [span('00:00', '07:00'), work])).toEqual([span('17:30', '18:00')]);
  });
});
