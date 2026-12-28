/**
 * Makes a file like Loop Habit Tracker's full backup, with invented habits: its own two tables as its
 * migrations left them (columns added one by one), its numbers for days and colours. Run by itself it
 * writes the kept fixture again: `bun ./__tests__/sqlite/loopFile.ts`.
 */
import {Database} from 'bun:sqlite';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';

export const FIXTURE = join(__dirname, '..', 'fixtures', 'loop', 'loop-backup.db');

const DAY_MS = 86_400_000;
export const at = (day: string): number => Date.parse(`${day}T00:00:00Z`);

export const makeLoopFile = (pageSize = 512): Uint8Array => {
  const db = new Database(':memory:');
  db.exec(`PRAGMA page_size = ${pageSize}`);
  db.exec('CREATE TABLE android_metadata (locale TEXT)');
  db.exec(
    'CREATE TABLE Habits (Id INTEGER PRIMARY KEY AUTOINCREMENT, archived INTEGER, color INTEGER, description TEXT, ' +
      'freq_den INTEGER, freq_num INTEGER, highlight INTEGER, name TEXT, position INTEGER, reminder_hour INTEGER, ' +
      'reminder_min INTEGER, reminder_days INTEGER NOT NULL DEFAULT 127, type INTEGER NOT NULL DEFAULT 0, ' +
      'target_type INTEGER NOT NULL DEFAULT 0, target_value REAL NOT NULL DEFAULT 0, unit TEXT NOT NULL DEFAULT "")',
  );
  db.exec(
    'CREATE TABLE Repetitions (id INTEGER PRIMARY KEY AUTOINCREMENT, habit INTEGER REFERENCES Habits(Id), timestamp INTEGER, value INTEGER NOT NULL)',
  );
  db.exec('ALTER TABLE Habits ADD COLUMN question TEXT');
  db.exec('ALTER TABLE Habits ADD COLUMN uuid TEXT');
  db.exec('ALTER TABLE Repetitions ADD COLUMN notes TEXT');
  const habit = db.prepare(
    'INSERT INTO Habits (Id, archived, color, description, freq_num, freq_den, name, position, reminder_hour, ' +
      'reminder_min, reminder_days, type, target_type, target_value, unit, question) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
  );
  // Second in Loop's order though made first. Its reminder: Monday to Friday (Loop's first bit is Saturday).
  habit.run(1, 0, 8, 'Slowly, with a pen', 1, 1, 'Read ёлка', 1, 21, 5, 124, 0, 0, 0, '', 'Did you read today?');
  habit.run(2, 0, 0, '', 3, 7, 'Run', 0, null, null, 0, 0, 0, 0, '', '');
  habit.run(3, 1, 11, '', 1, 7, 'Kilometres', 2, null, null, 127, 1, 0, 12.5, 'km', '');
  const day = db.prepare('INSERT INTO Repetitions (habit, timestamp, value, notes) VALUES (?,?,?,?)');
  const start = at('2025-01-01');
  // Two hundred days of reading, every tenth not: enough for the table to need several pages.
  for (let i = 0; i < 200; i++) {
    day.run(1, start + i * DAY_MS, i % 10 === 9 ? 0 : 2, null);
  }
  day.run(1, at('2025-07-20'), 3, 'On the road');
  day.run(1, at('2025-07-21'), -1, null);
  // A note too long for one page.
  day.run(1, at('2025-07-22'), 2, 'A long evening. '.repeat(80).trim());
  // Loop's own "enough that week" (1) between two ticks of a habit of three times a week.
  day.run(2, at('2025-03-03'), 2, null);
  day.run(2, at('2025-03-04'), 1, null);
  day.run(2, at('2025-03-05'), 2, null);
  day.run(3, at('2025-03-03'), 4250, null);
  const bytes = db.serialize();
  db.close();
  return bytes;
};

if (import.meta.main) {
  writeFileSync(FIXTURE, makeLoopFile());
}
