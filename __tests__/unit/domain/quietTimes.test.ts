/** The usually free stretches of a week (Spent, stage 4), and the habit put to each. */
import type {PlacedBlock} from '../../../src/domain/blocks';
import {shiftIsoDay} from '../../../src/domain/dates';
import type {HabitData, HabitEntryData} from '../../../src/domain/habits';
import {
  quietSuggestions,
  quietTimes,
  readDismissals,
  writeDismissals,
  type QuietTime,
} from '../../../src/domain/quietTimes';
import type {Span} from '../../../src/domain/time';
import type {IsoDay} from '../../../src/domain/types';
import {weekdayOf} from '../../../src/domain/weekdays';

const at = (day: string, clock: string): number => new Date(`${day}T${clock}:00`).getTime();
/** Four weeks from Monday 2 November 2026. */
const DAYS = Array.from({length: 28}, (_, i) => shiftIsoDay('2026-11-02', i));
const span = (day: string, from: string, to: string): Span => ({start: at(day, from), end: at(day, to)});
/** A day filled from 7 to 22 but for one gap. */
const fullBut = (day: IsoDay, from: string, to: string): Span[] => [span(day, '07:00', from), span(day, to, '22:00')];
const WEDNESDAY = 8;
const WORKING_DAYS = 62;

it('a gap most Wednesdays have is a quiet time; one Wednesday that was busy does not take it away', () => {
  const entries = DAYS.flatMap((day, i) =>
    weekdayOf(day) === 3 && i !== 2 ? fullBut(day, '19:00', '20:30') : fullBut(day, '22:00', '22:00'),
  );
  expect(quietTimes(entries, [], DAYS)).toEqual([{days: WEDNESDAY, start: 19 * 60, end: 20 * 60 + 30}]);
});

it('the same gap on several weekdays is one quiet time, and a time block fills it', () => {
  const entries = DAYS.flatMap(day =>
    weekdayOf(day) % 6 === 0 ? fullBut(day, '22:00', '22:00') : fullBut(day, '18:00', '19:00'),
  );
  expect(quietTimes(entries, [], DAYS)).toEqual([{days: WORKING_DAYS, start: 18 * 60, end: 19 * 60}]);
  const blocks = DAYS.filter(day => weekdayOf(day) === 1).map(
    day => ({...span(day, '18:00', '19:00')}) as PlacedBlock, // only its span is read
  );
  expect(quietTimes(entries, blocks, DAYS)).toEqual([{days: WORKING_DAYS - 2, start: 18 * 60, end: 19 * 60}]);
});

it('a few minutes over the edge do not fill a half hour', () => {
  const entries = DAYS.flatMap(day => fullBut(day, '19:04', '20:00'));
  expect(quietTimes(entries, [], DAYS)).toEqual([{days: 127, start: 19 * 60, end: 20 * 60}]);
});

it('less than two weeks of records say nothing, nor does a day hardly anything was recorded on', () => {
  const entries = DAYS.flatMap(day => fullBut(day, '19:00', '20:30'));
  expect(quietTimes(entries.slice(0, 20), [], DAYS)).toEqual([]);
  expect(quietTimes([], [], DAYS)).toEqual([]);
  // One hour a day in the morning leaves a day that was not written down, not a free one.
  expect(
    quietTimes(
      DAYS.map(day => span(day, '07:00', '08:00')),
      [],
      DAYS,
    ),
  ).toEqual([]);
});

const habit = (id: string, sortOrder: number, over: Partial<HabitData> = {}): HabitData => ({
  id,
  userId: 'u1',
  title: id,
  question: '',
  note: '',
  kind: 'yesNo',
  unit: '',
  target: 0,
  targetKind: 'atLeast',
  times: 1,
  perDays: 1,
  categoryId: null,
  icon: null,
  color: '#000000',
  reminderMinute: null,
  reminderDays: 127,
  timerBy: 'none',
  timerTitle: '',
  timerMinutes: 0,
  takesMinutes: 0,
  archivedAt: null,
  sortOrder,
  ...over,
});
const done = (habitId: string, day: string): HabitEntryData => ({
  id: `${habitId} ${day}`,
  habitId,
  day: day as IsoDay,
  state: 'done',
  value: 0,
  source: 'hand',
  note: '',
});
const EVENING: QuietTime = {days: WORKING_DAYS, start: 1140, end: 1230};
const NOON: QuietTime = {days: WEDNESDAY, start: 720, end: 750};

it('the habit kept least gets the time free on the most days, and each time one habit', () => {
  const habits = [habit('Read', 1, {takesMinutes: 20}), habit('Stretch', 2, {takesMinutes: 10})];
  expect(quietSuggestions([NOON, EVENING], habits, [done('Read', '2026-11-02')], [])).toEqual([
    {...EVENING, habitId: 'Stretch', title: 'Stretch', minutes: 10},
    {...NOON, habitId: 'Read', title: 'Read', minutes: 20},
  ]);
});

it('a habit too long for a gap, with a reminder of its own, given up or of doing less gets none', () => {
  const habits = [
    habit('Long walk', 1, {takesMinutes: 45}),
    habit('Reminded', 2, {reminderMinute: 480}),
    habit('Given up', 3, {archivedAt: 5}),
    habit('Sweets', 4, {kind: 'number', targetKind: 'atMost', target: 2}),
  ];
  expect(quietSuggestions([NOON], habits, [], [])).toEqual([]);
  expect(quietSuggestions([EVENING], habits, [], []).map(one => one.title)).toEqual(['Long walk']);
});

it('a time with a habit’s reminder in it is taken, on the days they share', () => {
  const waiting = habit('Read', 1);
  const reminded = (over: Partial<HabitData>) =>
    habit('Stretch', 2, {reminderMinute: 1140, reminderDays: 127, ...over});
  const suggested = (other: HabitData) => quietSuggestions([EVENING], [waiting, other], [], []).map(one => one.title);
  expect(suggested(reminded({}))).toEqual([]);
  expect(suggested(reminded({reminderDays: 65}))).toEqual(['Read']);
  expect(suggested(reminded({reminderMinute: 1230}))).toEqual(['Read']);
  expect(suggested(reminded({archivedAt: 5}))).toEqual(['Read']);
});

it('one turned down does not come back at about that time, and may at another', () => {
  const habits = [habit('Read', 1)];
  const no = [{habitId: 'Read', start: 1110}];
  expect(quietSuggestions([EVENING], habits, [], no)).toEqual([]);
  expect(quietSuggestions([EVENING, NOON], habits, [], no)).toEqual([
    {...NOON, habitId: 'Read', title: 'Read', minutes: 0},
  ]);
});

it('between two free on as many days the longer comes first, and three are the most', () => {
  const times = [
    {days: 2, start: 720, end: 750},
    {days: 4, start: 720, end: 780},
    {days: 8, start: 900, end: 930},
    {days: 16, start: 960, end: 990},
  ];
  const habits = ['a', 'b', 'c', 'd'].map((id, i) => habit(id, i));
  const suggested = quietSuggestions(times, habits, [], []);
  expect(suggested.map(one => one.days)).toEqual([4, 2, 8]);
});

it('what was turned down is kept as one line of text', () => {
  const no = [
    {habitId: 'h1', start: 1140},
    {habitId: 'h2', start: 60},
  ];
  expect(readDismissals(writeDismissals(no))).toEqual(no);
  expect(readDismissals(null)).toEqual([]);
  expect(readDismissals('broken h1@ @5 h3@x')).toEqual([]);
});
