/**
 * Last week on Today (Spent): on which days it is said, which week it is after "Week starts on" was
 * changed, and its three figures, each left out when it, or what it would be compared with, is not there.
 */
import type {HabitData, HabitEntryData} from '../../../src/domain/habits';
import type {ReviewPayment, ReviewRows} from '../../../src/domain/monthFindings';
import {HOUR_MS, MINUTE_MS, type TimeEntryData} from '../../../src/domain/time';
import {reportPeriod, weekOf} from '../../../src/domain/timeReport';
import type {IsoDay} from '../../../src/domain/types';
import {isWeekFrom, isWeekNew, weekLookBack} from '../../../src/domain/weekLookBack';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();

const NOTHING: ReviewRows = {
  payments: [],
  refunds: [],
  entries: [],
  rules: [],
  blocks: [],
  tasks: [],
  taskEntries: [],
  habits: [],
  habitEntries: [],
  timeGoals: [],
  screen: [],
};
/** Monday, 16 November 2026, weeks from Monday: the 9th to the 15th next to the 2nd to the 8th. */
const TODAY = '2026-11-16';
const STARTS = {weekOffset: 1, monthStartDay: 1};
const MONDAY = {
  week: reportPeriod('week', 1, TODAY, STARTS),
  before: weekOf('2026-11-08', 1),
  today: TODAY as IsoDay,
  now: at(TODAY, '09:00'),
  ...STARTS,
};
const look = (rows: Partial<ReviewRows>) => weekLookBack({...NOTHING, ...rows}, MONDAY);

const paid = (title: string, amount: number, day: string): ReviewPayment => ({
  title,
  amount,
  categoryId: 'other',
  date: `${day}T12:00:00`,
  timeEntryId: null,
  recurring: false,
});
let made = 0;
const did = (title: string, day: string, from: string, to: string): TimeEntryData => ({
  id: `e${++made}`,
  userId: 'u1',
  taskId: null,
  title,
  categoryId: null,
  startAt: at(day, from),
  endAt: at(day, to),
});
const habit = (id: string, over: Partial<HabitData> = {}) =>
  ({id, title: id, kind: 'yesNo', target: 0, targetKind: 'atLeast', times: 1, perDays: 1, ...over}) as HabitData;
const said = (habitId: string, day: string, over: Partial<HabitEntryData> = {}) =>
  ({habitId, day, state: 'done', value: 0, ...over}) as HabitEntryData;

it('is said on the first two days of a week, whichever day that starts on', () => {
  const newOn = (weekOffset: number) =>
    ['2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18'].filter(day =>
      isWeekNew(day as IsoDay, weekOffset),
    );
  expect(newOn(1)).toEqual(['2026-11-16', '2026-11-17']);
  expect(newOn(0)).toEqual(['2026-11-15', '2026-11-16']);
  expect(newOn(6)).toEqual(['2026-11-14', '2026-11-15']);
});

it('knows a week put away by its first day, also after weeks were made to start on another', () => {
  const week = MONDAY.week.period;
  expect(['2026-11-07', '2026-11-08', '2026-11-09'].every(day => isWeekFrom(week, day))).toBe(true);
  expect(isWeekFrom(week, '2026-11-02')).toBe(false);
  expect(isWeekFrom(week, '2026-11-16')).toBe(false);
  expect(isWeekFrom(week, 'nonsense')).toBe(false);
});

it('says nothing of a week with nothing in it, whatever the one before held', () => {
  expect(look({})).toBeNull();
  expect(
    look({
      payments: [paid('Taxi', 7, '2026-11-04'), paid('Taxi', 7, '2026-11-16')],
      entries: [did('Walk', '2026-11-04', '10:00', '11:00')],
      habits: [habit('read')],
      habitEntries: [said('read', '2026-11-04'), said('read', '2026-11-12', {state: 'missed'})],
    }),
  ).toBeNull();
});

it('puts each figure next to the week before', () => {
  expect(
    look({
      // The 15th is the week's last day, the 16th no longer in it.
      payments: [
        paid('Lunch', 10.1, '2026-11-08'),
        paid('Lunch', 20.2, '2026-11-09'),
        paid('Lunch', 30.3, '2026-11-15'),
        paid('Lunch', 99, '2026-11-16'),
      ],
      refunds: [{title: 'Lunch', amount: 5.5, categoryId: 'other', date: '2026-11-13'}],
      entries: [
        did('Walk', '2026-11-05', '10:00', '13:00'),
        did('Walk', '2026-11-10', '10:00', '11:00'),
        // At the same time: counted once, as on Stats.
        did('Call', '2026-11-10', '10:30', '11:30'),
      ],
      habits: [habit('read'), habit('stretch')],
      habitEntries: [
        said('read', '2026-11-03'),
        said('read', '2026-11-09'),
        said('read', '2026-11-10'),
        said('read', '2026-11-11', {state: 'missed'}),
        said('stretch', '2026-11-15'),
        said('stretch', '2026-11-16'),
      ],
    }),
  ).toEqual({
    ms: {value: 1.5 * HOUR_MS, change: -1.5 * HOUR_MS},
    spent: {value: 45, change: 34.9},
    kept: {value: 3, change: 2},
    finding: null,
  });
});

it('leaves out what is not there, and a comparison with a week that had nothing', () => {
  expect(look({payments: [paid('Lunch', 10, '2026-11-10')]})).toEqual({
    ms: null,
    spent: {value: 10, change: null},
    kept: null,
    finding: null,
  });
  // Only money back: still something, and below nothing.
  expect(
    look({
      payments: [paid('Shoes', 60, '2026-11-04')],
      refunds: [{title: 'Shoes', amount: 60, categoryId: 'other', date: '2026-11-10'}],
      entries: [did('Walk', '2026-11-10', '10:00', '11:00')],
    }),
  ).toMatchObject({ms: {value: HOUR_MS, change: null}, spent: {value: -60, change: -120}, kept: null});
});

it('calls a difference of less than a minute none, as Stats does', () => {
  const walk = did('Walk', '2026-11-10', '10:00', '11:00');
  const before = did('Walk', '2026-11-03', '10:00', '11:00');
  const longer = {...walk, endAt: at('2026-11-10', '11:00') + MINUTE_MS / 2};
  expect(look({entries: [longer, before]})?.ms).toEqual({value: HOUR_MS + MINUTE_MS / 2, change: 0});
  // Half a minute in all week is no time at all.
  expect(look({entries: [{...walk, endAt: walk.startAt + MINUTE_MS / 2}]})).toBeNull();
});

it('counts a number wanted over several days on the days it was reached', () => {
  const run = habit('run', {kind: 'number', target: 10, times: 1, perDays: 7});
  expect(
    look({
      habits: [run],
      habitEntries: [
        // 6 km on Saturday the 7th and 5 on the 9th: ten in seven days, reached on the 9th.
        said('run', '2026-11-07', {value: 6}),
        said('run', '2026-11-09', {value: 5}),
        said('run', '2026-11-15', {value: 2}),
      ],
    })?.kept,
  ).toEqual({value: 1, change: null});
});

it('names what changed most, but only what changed', () => {
  const taxis = (days: readonly string[]) => days.map(day => paid('Taxi', 7, day));
  const before = [...taxis(['2026-11-02']), ...[2, 3, 4, 5].map(day => paid('Lunch', 8, `2026-11-0${day}`))];
  const now = [
    ...taxis(['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12']),
    ...[10, 11, 12, 13].map(day => paid('Lunch', 8, `2026-11-${day}`)),
  ];
  expect(look({payments: [...before, ...now]})?.finding).toMatchObject({kind: 'title', title: 'Taxi', change: 'more'});
  // With nothing before it, "most of the money went on" is no change.
  expect(look({payments: now})?.finding).toBeNull();
});
