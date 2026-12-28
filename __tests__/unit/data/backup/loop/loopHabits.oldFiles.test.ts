/**
 * What Loop's older versions wrote, and rows no version should have: read as well as they can be, never
 * refused. The rows are given as the SQLite reader hands them over.
 */
import {readLoopBackup, type LoopHabit} from '../../../../../src/data/backup/loop/loopHabits';
import type {SqliteRow} from '../../../../../src/data/backup/loop/sqliteReader';
import {EVERY_DAY} from '../../../../../src/domain/weekdays';

let mockTables: Record<string, SqliteRow[]> = {};
jest.mock('../../../../../src/data/backup/loop/sqliteReader', () => ({
  ...jest.requireActual('../../../../../src/data/backup/loop/sqliteReader'),
  openSqlite: () => (name: string) => mockTables[name] ?? null,
}));

const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
const read = (habits: SqliteRow[], repetitions: SqliteRow[] = []): LoopHabit[] => {
  mockTables = {Habits: habits, Repetitions: repetitions};
  const result = readLoopBackup('');
  if (!result.ok) {
    throw new Error(result.reason);
  }
  return result.habits;
};
const row = (over: SqliteRow = {}): SqliteRow => ({id: 1, name: 'Read', freq_num: 1, freq_den: 1, color: 0, ...over});

it('before there were questions, the description was the question', () => {
  expect(read([row({description: 'Did you read?'})])[0]?.fields).toMatchObject({question: 'Did you read?', note: ''});
  expect(read([row({description: 'A chapter', question: ''})])[0]?.fields).toMatchObject({
    question: '',
    note: 'A chapter',
  });
});

it('a habit with no name is called by its question, or by its place', () => {
  const titles = read([row({name: '', question: 'Did you read?'}), row({name: null, question: ''})]).map(
    ({fields}) => fields.title,
  );
  expect(titles).toEqual(['Did you read?', '#2']);
});

it('a colour stored as itself becomes the usual one', () => {
  expect(read([row({color: -16_738_680})])[0]?.fields.color).toBe('#4588BB');
  expect(read([row({color: null})])[0]?.fields.color).toBe('#4588BB');
});

it('a reminder that is no time of day, or on no day, is none', () => {
  const reminder = (hour: number, minute: number, days: number) =>
    read([row({reminder_hour: hour, reminder_min: minute, reminder_days: days})])[0]?.fields;
  const none = {reminderMinute: null, reminderDays: EVERY_DAY};
  for (const [hour, minute, days] of [
    [24, 0, 127],
    [8, 60, 127],
    [8.5, 0, 127],
    [8, 0, 0],
  ] as const) {
    expect(reminder(hour, minute, days)).toMatchObject(none);
  }
  expect(reminder(0, 0, 127)).toMatchObject({reminderMinute: 0, reminderDays: EVERY_DAY});
});

it('an "at most" habit keeps its limit, and a target below nothing is nothing', () => {
  const [limit, odd] = read([
    row({type: 1, target_type: 1, target_value: 2, freq_num: 1, freq_den: 7, unit: 'cups'}),
    row({type: 1, target_value: -3}),
  ]);
  expect(limit?.fields).toMatchObject({targetKind: 'atMost', target: 2, unit: 'cups', times: 1, perDays: 7});
  expect(odd?.fields).toMatchObject({targetKind: 'atLeast', target: 0});
});

it('an old daily tick counts, the later of two rows for one day wins, and days that cannot be are left out', () => {
  const tick = (timestamp: SqliteRow[string], value: number): SqliteRow => ({habit: 1, timestamp, value});
  const [habit] = read(
    [row()],
    [
      tick(at('2015-05-02'), 1),
      tick(at('2015-05-01'), 2),
      tick(at('2015-05-01'), 0),
      tick(-86_400_000, 2),
      tick(8.64e15, 2),
      tick(null, 2),
      tick(at('2015-05-03'), 77),
    ],
  );
  expect(habit?.days.map(({day, state}) => [day, state])).toEqual([
    ['2015-05-01', 'missed'],
    ['2015-05-02', 'done'],
  ]);
});

it('a number habit has no value for a day without one', () => {
  const [habit] = read([row({type: 1, target_value: 1})], [{habit: 1, timestamp: at('2024-05-01'), value: -1}]);
  expect(habit?.days).toEqual([]);
});
