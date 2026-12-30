/** Days that go together: told only when there are enough days of both kinds, and they fall clearly apart. */
import {goTogether} from '../../../src/domain/goTogether';
import type {DayRows} from '../../../src/domain/goTogether';
import type {HabitData, HabitEntryData} from '../../../src/domain/habits';
import {HOUR_MS, type TimeEntryData} from '../../../src/domain/time';
import {daysOf, type Period} from '../../../src/domain/period';
import type {IsoDay} from '../../../src/domain/types';

const NOTHING: DayRows = {payments: [], refunds: [], entries: [], habits: [], habitEntries: [], screen: []};
const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
const HABIT = {
  id: 'walk',
  title: 'Evening walk',
  kind: 'yesNo',
  times: 1,
  perDays: 1,
  target: 1,
  targetKind: 'atLeast',
  archivedAt: null,
} as HabitData; // what is read of a habit

const MONTHS: Period = {start: '2026-09-01', next: '2026-11-01'};
const DAYS = daysOf(MONTHS); // 61 of them
const TODAY = '2026-11-05';
const find = (rows: Partial<DayRows>) => goTogether({...NOTHING, ...rows}, MONTHS, TODAY, at(TODAY, '12:00'));
/** A little different every day, as days are. */
const wobble = (index: number): number => (index * 7) % 5;

const walked = (isOn: (index: number) => boolean): HabitEntryData[] =>
  DAYS.map((day, index) => ({
    id: day,
    habitId: 'walk',
    day,
    state: isOn(index) ? 'done' : 'missed',
    value: 1,
    source: 'hand',
    note: '',
  }));
const phone = (hoursOf: (index: number) => number, days: readonly IsoDay[] = DAYS) =>
  days.map((day, index) => ({day, ms: hoursOf(index) * HOUR_MS, unlocks: 0, spans: [], apps: []}));
const isThird = (index: number): boolean => index % 3 === 0;

it('a habit whose days have less phone', () => {
  const [pair, ...others] = find({
    habits: [HABIT],
    habitEntries: walked(isThird),
    screen: phone(index => (isThird(index) ? 2 : 4) + wobble(index) / 10),
  });
  expect(pair).toMatchObject({
    mark: {of: 'habit', title: 'Evening walk'},
    measure: 'phone',
    daysWith: 21,
    daysWithout: 40,
  });
  expect(pair?.withIt).toBeLessThan(2.5 * HOUR_MS);
  expect(pair?.without).toBeGreaterThan(4 * HOUR_MS);
  expect(others).toEqual([]);
});

it('says nothing when the days are alike, or differ only by an accident', () => {
  const rows = {habits: [HABIT], habitEntries: walked(isThird)};
  expect(find({...rows, screen: phone(index => 3 + wobble(index))})).toEqual([]);
  // One enormous day makes the averages far apart, and the days are the same.
  expect(find({...rows, screen: phone(index => (index === 0 ? 300 : 3 + wobble(index) / 10))})).toEqual([]);
});

it('says nothing with too few days of one kind', () => {
  const rare = (index: number): boolean => index < 9;
  expect(find({habits: [HABIT], habitEntries: walked(rare), screen: phone(index => (rare(index) ? 1 : 5))})).toEqual(
    [],
  );
});

it('leaves out skipped days, and those before the phone was known', () => {
  const entries = walked(isThird).map((entry, index) =>
    index % 3 === 1 ? {...entry, state: 'skipped' as const} : entry,
  );
  const late = DAYS.slice(21);
  const [pair] = find({
    habits: [HABIT],
    habitEntries: entries,
    screen: phone(index => (isThird(index) ? 1 : 5) + wobble(index) / 10, late),
  });
  expect([pair?.daysWith, pair?.daysWithout]).toEqual([14, 13]);
});

it('an activity is set beside the money, never beside its own time; bills are nobody’s doing', () => {
  const entries = DAYS.filter((_, index) => isThird(index)).map(
    day =>
      ({
        id: day,
        title: 'Shopping',
        categoryId: null,
        startAt: at(day, '10:00'),
        endAt: at(day, '12:00'),
      }) as TimeEntryData,
  );
  const payments = DAYS.flatMap((day, index) => [
    {
      title: `Thing${index}`,
      categoryId: 'c',
      amount: isThird(index) ? 80 : 10 + wobble(index),
      date: `${day}T11:00:00`,
    },
    {title: 'Rent', categoryId: 'c', amount: isThird(index) ? 0 : 900, date: `${day}T00:00:00`, recurringId: 'r'},
  ]);
  const found = find({entries, payments});
  expect(found).toEqual([
    expect.objectContaining({mark: {of: 'activity', title: 'Shopping'}, measure: 'money', withIt: 80}),
  ]);
});

it('a thing paid for is set beside the time, never beside the money', () => {
  const entries = DAYS.map(
    (day, index) =>
      ({
        id: day,
        title: `Work ${index}`,
        categoryId: null,
        startAt: at(day, '08:00'),
        endAt: at(day, isThird(index) ? '17:00' : '10:00'),
      }) as TimeEntryData,
  );
  const payments = DAYS.map((day, index) => ({
    title: isThird(index) ? 'Taxi' : `Thing${index}`,
    categoryId: isThird(index) ? 'a' : 'b',
    amount: isThird(index) ? 50 : 5,
    date: `${day}T18:00:00`,
  }));
  expect(find({entries, payments})).toEqual([
    expect.objectContaining({
      mark: {of: 'paid', title: 'Taxi'},
      measure: 'time',
      withIt: 9 * HOUR_MS,
      without: 2 * HOUR_MS,
    }),
  ]);
});

it('says it once for things that are always on the same days', () => {
  const second: HabitData = {...HABIT, id: 'water', title: 'Water'};
  const both = [
    ...walked(isThird),
    ...walked(isThird).map(entry => ({...entry, id: `w${entry.id}`, habitId: 'water'})),
  ];
  const screen = phone(index => (isThird(index) ? 2 : 4) + wobble(index) / 10);
  expect(find({habits: [HABIT, second], habitEntries: both, screen})).toHaveLength(1);
});
