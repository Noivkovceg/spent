/**
 * The time report's figures (Spent, stage 1): which days a week or month holds, what it is fairly compared
 * with, and how time and money add up by category and by activity.
 */
import {busiestHours, reportPeriod, timeReport, weeksBack, type ReportPeriod} from '../../../src/domain/timeReport';
import {HOUR_MS, MINUTE_MS, daySpan, type TimeEntryData} from '../../../src/domain/time';

const MONDAY_FIRST = {weekOffset: 1, monthStartDay: 1};
const THURSDAY = '2026-10-08';

const at = (day: string, clock: string): number => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  const [hours = 0, minutes = 0] = clock.split(':').map(Number);
  return new Date(year, month - 1, date, hours, minutes).getTime();
};

describe('the period', () => {
  it('is the week today is in, from the day the user starts weeks on', () => {
    expect(reportPeriod('week', 0, THURSDAY, MONDAY_FIRST).period).toEqual({start: '2026-10-05', next: '2026-10-12'});
    expect(reportPeriod('week', 0, THURSDAY, {weekOffset: 0, monthStartDay: 1}).period).toEqual({
      start: '2026-10-04',
      next: '2026-10-11',
    });
    expect(reportPeriod('week', 2, THURSDAY, MONDAY_FIRST).period.start).toBe('2026-09-21');
  });

  it('is the month today is in, from the day the user starts months on', () => {
    expect(reportPeriod('month', 0, THURSDAY, MONDAY_FIRST).period).toEqual({start: '2026-10-01', next: '2026-11-01'});
    expect(reportPeriod('month', 1, THURSDAY, {weekOffset: 1, monthStartDay: 25}).period).toEqual({
      start: '2026-08-25',
      next: '2026-09-25',
    });
  });

  it('compares one still going on with as many days of the one before', () => {
    // Monday to Thursday, four days, against the last Monday to Thursday.
    expect(reportPeriod('week', 0, THURSDAY, MONDAY_FIRST).before).toEqual({
      start: daySpan('2026-09-28').start,
      end: daySpan('2026-10-02').start,
    });
  });

  it('compares one that is over with the whole one before', () => {
    expect(reportPeriod('week', 1, THURSDAY, MONDAY_FIRST).before).toEqual({
      start: daySpan('2026-09-21').start,
      end: daySpan('2026-09-28').start,
    });
  });
});

it('counts the weeks back to a day by the user’s own weeks', () => {
  // Sunday the 4th: last week when weeks start on Monday, this one when they start on Sunday.
  expect(weeksBack('2026-10-04', THURSDAY, 1)).toBe(1);
  expect(weeksBack('2026-10-04', THURSDAY, 0)).toBe(0);
  expect(weeksBack('2026-09-21', THURSDAY, 1)).toBe(2);
  expect(weeksBack('2026-10-20', THURSDAY, 1)).toBe(0);
});

describe('the figures', () => {
  const entry = (id: string, day: string, from: string, to: string | null, over: Partial<TimeEntryData> = {}) => ({
    id,
    userId: 'u1',
    taskId: null,
    title: id,
    categoryId: null,
    startAt: at(day, from),
    endAt: to === null ? null : at(day, to),
    ...over,
  });
  const report = (
    entries: TimeEntryData[],
    paid: Array<{entryId: string; amount: number}> = [],
    period: ReportPeriod = reportPeriod('week', 0, THURSDAY, MONDAY_FIRST),
  ) => timeReport({entries, paid}, period, THURSDAY, at(THURSDAY, '20:00'));

  it('counts overlapping time once in the total and in full for each category', () => {
    const {totalMs, categories, days, perDayMs} = report([
      entry('Work', '2026-10-05', '9:00', '12:00', {categoryId: 'job'}),
      entry('Call', '2026-10-05', '10:00', '11:00', {categoryId: 'family'}),
      entry('Work', '2026-10-07', '9:00', '10:00', {categoryId: 'job'}),
    ]);
    expect(totalMs).toBe(4 * HOUR_MS);
    expect(perDayMs).toBe(HOUR_MS); // four days so far
    expect(categories.map(({key, ms, count}) => [key, ms / HOUR_MS, count])).toEqual([
      ['job', 4, 2],
      ['family', 1, 1],
    ]);
    expect(days).toHaveLength(7);
    expect(days.map(({ms}) => ms / HOUR_MS)).toEqual([3, 0, 1, 0, 0, 0, 0]);
  });

  it('says how each category and the total changed, and nothing where there was nothing before', () => {
    const now = entry('Work', '2026-10-05', '9:00', '12:00', {categoryId: 'job'});
    expect(report([now]).changeMs).toBeNull();
    const {changeMs, categories} = report([now, entry('Work', '2026-09-28', '9:00', '10:00', {categoryId: 'job'})]);
    expect(changeMs).toBe(2 * HOUR_MS);
    expect(categories[0]?.beforeMs).toBe(HOUR_MS);
  });

  it('puts an activity under the words and category it was last given', () => {
    const {activities} = report([
      entry('a', '2026-10-07', '9:00', '9:30', {title: 'Taxi', categoryId: 'transport'}),
      entry('b', '2026-10-05', '9:00', '9:30', {title: 'taxi ', categoryId: null}),
    ]);
    expect(activities).toEqual([
      expect.objectContaining({title: 'Taxi', categoryId: 'transport', ms: HOUR_MS, count: 2}),
    ]);
  });

  it('adds what was paid to its entry, and leaves out what was paid in another week', () => {
    const {spent, categories, activities} = report(
      [
        entry('ride', '2026-10-07', '9:00', '9:30', {title: 'Taxi', categoryId: 'transport'}),
        entry('old', '2026-09-28', '9:00', '9:30', {title: 'Taxi', categoryId: 'transport'}),
      ],
      [
        {entryId: 'ride', amount: 20.1},
        {entryId: 'ride', amount: 5.2},
        {entryId: 'old', amount: 1000},
      ],
    );
    expect([spent, categories[0]?.spent, activities[0]?.spent]).toEqual([25.3, 25.3, 25.3]);
  });

  it('counts a running timer up to now', () => {
    expect(report([entry('Work', THURSDAY, '19:15', null)]).totalMs).toBe(45 * MINUTE_MS);
  });
});

it('the busiest hours are the three in a row with the most time, without empty ones at either end', () => {
  const hours = Array.from({length: 24}, () => 0);
  expect(busiestHours(hours)).toBeNull();
  hours[9] = 10;
  hours[11] = 10;
  hours[20] = 15;
  expect(busiestHours(hours)).toEqual({from: 9, last: 11});
  hours[20] = 40;
  expect(busiestHours(hours)).toEqual({from: 20, last: 20});
});
