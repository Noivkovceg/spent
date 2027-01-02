/** A whole year beside the one before (Spent), on invented rows. Local time. */
import {toDayKey} from '../../../src/domain/dates';
import type {HabitData, HabitEntryData} from '../../../src/domain/habits';
import {monthKeysOf, yearBeforeSoFar, yearPeriod} from '../../../src/domain/period';
import type {IsoDay} from '../../../src/domain/types';
import {yearReview, type ReviewYears, type YearRows} from '../../../src/domain/yearReview';

const HOUR = 3_600_000;
const at = (day: string, hour = 9): number => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).getTime();
let ids = 0;
const paid = (date: string, amount: number, title = 'Bread', categoryId = 'food') => ({
  id: `p${++ids}`,
  title,
  amount,
  categoryId,
  date: `${date}T10:00:00`,
});
const timed = (day: string, hours: number, title = 'Study') => ({
  id: `t${++ids}`,
  userId: 'u',
  taskId: null,
  title,
  categoryId: 'work',
  startAt: at(day),
  endAt: at(day) + hours * HOUR,
});
const NONE: YearRows = {payments: [], refunds: [], incomes: [], entries: [], habits: [], habitEntries: [], screen: []};
const over = (year: number): ReviewYears => ({
  keys: monthKeysOf(year),
  monthStartDay: 1,
  year: yearPeriod(year),
  before: yearPeriod(year - 1),
  today: `${year + 1}-01-02` as IsoDay,
  now: at(`${year + 1}-01-02`),
});
const running = (today: IsoDay): ReviewYears => {
  const year = Number(today.slice(0, 4));
  return {...over(year), before: yearBeforeSoFar(year, today), today, now: at(today, 12)};
};

it('a year with nothing in it says nothing', () => {
  expect(yearReview(NONE, over(2026))).toEqual({money: null, time: null, habits: [], phone: null});
});

describe('money', () => {
  const payments = [
    paid('2025-01-10', 100),
    paid('2025-06-10', 40, 'Bus', 'transport'),
    paid('2026-01-10', 90),
    paid('2026-02-10', 30),
    paid('2026-03-10', 200, 'Chair', 'home'),
    paid('2026-04-10', 20),
    paid('2026-05-10', 10),
    paid('2026-06-10', 15),
  ];

  it('tells the total beside last year, the months, where it went and what changed most', () => {
    const refunds = [{title: 'Bread', amount: 5, categoryId: 'food', date: '2026-06-12' as IsoDay}];
    const incomes = [{id: 'i', note: '', categoryId: 'pay', amount: 500, date: '2026-02-01' as IsoDay}];
    const {money} = yearReview({...NONE, payments, refunds, incomes}, over(2026));
    expect(money).toMatchObject({
      spent: 360,
      received: 500,
      spentBefore: 140,
      most: {key: '2026-03', figure: 200},
      // June is 15 less the 5 that came back: as little as May.
      least: {figure: 10},
      categories: [
        {id: 'home', spent: 200},
        {id: 'food', spent: 160},
      ],
      changed: [
        {id: 'home', spent: 200, before: 0},
        {id: 'food', spent: 160, before: 100},
        {id: 'transport', spent: 0, before: 40},
      ],
      largest: {title: 'Chair', amount: 200},
      often: {title: 'Bread', count: 5, spent: 165},
    });
  });

  it('compares with nothing when last year was written down from its middle only', () => {
    const {money} = yearReview({...NONE, payments: [paid('2025-06-10', 40), paid('2026-01-10', 90)]}, over(2026));
    expect(money).toMatchObject({spentBefore: null, changed: [], most: null, least: null, often: null});
  });

  it('a year still running is held against last year up to the same day', () => {
    const rows = {...NONE, payments: [paid('2025-01-10', 100), paid('2025-09-01', 999), paid('2026-03-01', 70)]};
    expect(yearReview(rows, running('2026-03-15')).money).toMatchObject({spent: 70, spentBefore: 100});
  });
});

it('time: two things at once count once, each in full for itself', () => {
  const entries = [
    timed('2025-01-05', 1),
    timed('2026-02-01', 3),
    timed('2026-02-01', 1, 'Call'),
    timed('2026-03-01', 2),
  ];
  expect(yearReview({...NONE, entries}, over(2026)).time).toMatchObject({
    ms: 5 * HOUR,
    msBefore: HOUR,
    most: null,
    activities: [
      {title: 'Study', ms: 5 * HOUR},
      {title: 'Call', ms: HOUR},
    ],
  });
});

describe('habits', () => {
  const habit = (id: string, archivedAt: number | null = null) =>
    // Only what the review reads of a habit.
    ({
      id,
      title: id,
      kind: 'yesNo',
      target: 0,
      targetKind: 'atLeast',
      times: 1,
      perDays: 1,
      icon: null,
      color: '#111111',
      archivedAt,
    }) as HabitData;
  const done = (habitId: string, from: string, days: number): HabitEntryData[] =>
    Array.from({length: days}, (_, i) => {
      const date = new Date(at(from));
      date.setDate(date.getDate() + i);
      return {id: `${habitId}${i}`, habitId, day: toDayKey(date), state: 'done', value: 0} as HabitEntryData;
    });

  it('counts from the day one began, with its longest run; the best kept first', () => {
    const habits = [habit('Read'), habit('Run')];
    const habitEntries = [...done('Read', '2026-12-02', 10), ...done('Run', '2026-12-12', 20)];
    expect(yearReview({...NONE, habits, habitEntries}, over(2026)).habits).toMatchObject([
      {id: 'Run', percent: 100, before: null, run: {length: 20}, givenUp: null},
      {id: 'Read', percent: 33, run: {length: 10}},
    ]);
  });

  it('one given up is asked nothing after that day, which is said', () => {
    const habits = [habit('Read', at('2026-03-01'))];
    const habitEntries = done('Read', '2026-02-01', 28);
    expect(yearReview({...NONE, habits, habitEntries}, over(2026)).habits).toMatchObject([
      {percent: 100, givenUp: '2026-03-01', run: {length: 28}},
    ]);
  });
});

it('the phone: an average day once there are two weeks of them, and the app most used', () => {
  const days = (count: number, hours: number) =>
    Array.from({length: count}, (_, i) => ({
      day: `2026-05-${String(i + 1).padStart(2, '0')}` as IsoDay,
      ms: hours * HOUR,
      unlocks: 1,
      spans: [],
      apps: [
        {app: 'a', name: 'Chat', ms: hours * HOUR * 0.75, opens: 1},
        {app: 'b', name: 'Maps', ms: hours * HOUR * 0.25, opens: 1},
      ],
    }));
  expect(yearReview({...NONE, screen: days(5, 2)}, over(2026)).phone).toBeNull();
  expect(yearReview({...NONE, screen: days(20, 2)}, over(2026)).phone).toMatchObject({
    perDayMs: 2 * HOUR,
    beforePerDayMs: null,
    app: {name: 'Chat', ms: 30 * HOUR},
  });
});
