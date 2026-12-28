/**
 * Loop Habit Tracker's full backup as habits of this app: the kept fixture (invented habits, made with
 * SQLite itself by __tests__/sqlite/loopFile.ts), and the files that are something else.
 */
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {readLoopBackup, type LoopHabit} from '../../../../../src/data/backup/loop/loopHabits';
import {WORK_DAYS} from '../../../../../src/domain/weekdays';

const FILE = readFileSync(join(__dirname, '..', '..', '..', '..', 'fixtures', 'loop', 'loop-backup.db'));
const read = (bytes: Uint8Array) => readLoopBackup(Buffer.from(bytes).toString('base64'));
const habits = (): LoopHabit[] => {
  const result = read(FILE);
  return result.ok ? result.habits : [];
};

it('reads the habits in Loop’s order, with their own words, rhythm, colour and reminder', () => {
  const [run, book, km] = habits();
  expect(run).toMatchObject({
    archived: false,
    fields: {title: 'Run', question: '', kind: 'yesNo', times: 3, perDays: 7, reminderMinute: null, color: '#D25555'},
  });
  expect(book?.fields).toMatchObject({
    title: 'Read ёлка',
    question: 'Did you read today?',
    note: 'Slowly, with a pen',
    times: 1,
    perDays: 1,
    reminderMinute: 21 * 60 + 5,
    // Loop counts its weekdays from Saturday.
    reminderDays: WORK_DAYS,
  });
  expect(km).toMatchObject({
    archived: true,
    fields: {
      title: 'Kilometres',
      kind: 'number',
      unit: 'km',
      target: 12.5,
      targetKind: 'atLeast',
      times: 1,
      perDays: 7,
    },
  });
});

it('reads every day: ticks, days said to be missed or skipped, notes and amounts', () => {
  const [run, book, km] = habits();
  expect(book?.days).toHaveLength(202);
  expect(book?.days[0]).toEqual({day: '2025-01-01', state: 'done', value: 1, note: ''});
  expect(book?.days[9]).toEqual({day: '2025-01-10', state: 'missed', value: 0, note: ''});
  expect(book?.days[200]).toEqual({day: '2025-07-20', state: 'skipped', value: 0, note: 'On the road'});
  // The 21st said nothing; the 22nd's note runs over several pages of the file.
  expect(book?.days[201]).toMatchObject({day: '2025-07-22', state: 'done'});
  expect(book?.days[201]?.note).toHaveLength(80 * 16 - 1);
  // What Loop filled in between two ticks is worked out here, not a tick.
  expect(run?.days.map(({day}) => day)).toEqual(['2025-03-03', '2025-03-05']);
  expect(km?.days).toEqual([{day: '2025-03-03', state: 'done', value: 4.25, note: ''}]);
});

describe('a file that is something else', () => {
  it('is told apart: the tables export, any other file, and one cut short', () => {
    expect(read(Buffer.from('PK\u0003\u0004rest'))).toEqual({ok: false, reason: 'csvExport'});
    expect(read(Buffer.from('{"version": 8}'))).toMatchObject({ok: false, reason: 'notLoop'});
    expect(read(new Uint8Array())).toMatchObject({ok: false, reason: 'notLoop'});
    expect(read(FILE.subarray(0, 3000))).toMatchObject({ok: false, reason: 'damaged'});
  });

  it('a database of another app has none of Loop’s tables', () => {
    // The same file with its two tables renamed where the file lists them.
    const other = Buffer.from(FILE.toString('latin1').replace(/Habits/g, 'Hobbit'), 'latin1');
    expect(read(other)).toEqual({ok: false, reason: 'notLoop'});
  });
});
