/** What stands behind one line of the time report (domain/timeDetail): figures worked by hand. */
import {activitiesOf, detailPeriods, entriesOfSubject, perPeriod, timeDetail} from '../../../src/domain/timeDetail';
import {HOUR_MS, MINUTE_MS, type TimeEntryData} from '../../../src/domain/time';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const did = (
  title: string,
  day: string,
  from: string,
  to: string,
  categoryId: string | null = null,
): TimeEntryData => ({
  id: `${title}-${day}-${from}`,
  userId: 'u1',
  taskId: null,
  title,
  categoryId,
  startAt: at(day, from),
  endAt: at(day, to),
});
const NOW = at('2026-11-06', '12:00');
// Sunday 1 November starts the week of Friday the 6th.
const OPTIONS = {weekOffset: 0, monthStartDay: 1};
const weeks = detailPeriods('week', 0, '2026-11-06', OPTIONS);
const thisWeek = weeks[7] ?? weeks[0]!;

const entries = [
  did('Reading', '2026-10-27', '20:00', '21:00', 'books'),
  did('reading ', '2026-11-02', '20:00', '20:30', 'books'),
  did('Letters', '2026-11-03', '09:00', '09:20', 'books'),
  did('Reading', '2026-11-04', '20:00', '21:00', 'books'),
  did('Walk', '2026-11-04', '08:00', '09:00'),
];

it('compares eight weeks or six months, the one asked for last', () => {
  expect(weeks.map(({period}) => period.start)).toEqual([
    '2026-09-13',
    '2026-09-20',
    '2026-09-27',
    '2026-10-04',
    '2026-10-11',
    '2026-10-18',
    '2026-10-25',
    '2026-11-01',
  ]);
  const months = detailPeriods('month', 1, '2026-11-06', OPTIONS);
  expect(months).toHaveLength(6);
  expect(months[5]?.period).toEqual({start: '2026-10-01', next: '2026-11-01'});
});

it('an activity is all the spellings of its title; a category all that was given it, or nothing', () => {
  expect(entriesOfSubject(entries, {of: 'activity', key: 'reading'})).toHaveLength(3);
  expect(entriesOfSubject(entries, {of: 'category', key: 'books'})).toHaveLength(4);
  expect(entriesOfSubject(entries, {of: 'category', key: ''}).map(entry => entry.title)).toEqual(['Walk']);
});

it('looks at one week: how much, how often, on which days and hours, and what it cost', () => {
  const reading = entriesOfSubject(entries, {of: 'activity', key: 'reading'});
  const paid = [
    {entryId: 'Reading-2026-11-04-20:00', amount: 300},
    {entryId: 'Reading-2026-10-27-20:00', amount: 999}, // another week's
    {entryId: 'Walk-2026-11-04-08:00', amount: 50}, // another activity's
  ];
  const detail = timeDetail({entries: reading, paid}, thisWeek, NOW);
  expect(detail).toMatchObject({ms: 90 * MINUTE_MS, beforeMs: HOUR_MS, count: 2, spent: 300});
  expect(detail.weekdays.map(ms => ms / MINUTE_MS)).toEqual([0, 30, 0, 60, 0, 0, 0]);
  expect(detail.hours[20]).toBe(90 * MINUTE_MS);
  expect(detail.sessions.map(entry => entry.startAt)).toEqual([at('2026-11-04', '20:00'), at('2026-11-02', '20:00')]);
  expect(perPeriod(reading, weeks, NOW).map(({ms}) => ms / MINUTE_MS)).toEqual([0, 0, 0, 0, 0, 0, 60, 90]);
});

it('says what a category was made of, the longest first, under the words last given', () => {
  const {sessions} = timeDetail(
    {entries: entriesOfSubject(entries, {of: 'category', key: 'books'}), paid: []},
    thisWeek,
    NOW,
  );
  expect(activitiesOf(sessions, thisWeek.window, NOW)).toEqual([
    {key: 'reading', title: 'Reading', ms: 90 * MINUTE_MS, count: 2},
    {key: 'letters', title: 'Letters', ms: 20 * MINUTE_MS, count: 1},
  ]);
});
