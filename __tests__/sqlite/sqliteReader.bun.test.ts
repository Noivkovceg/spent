/**
 * The reader of other apps' SQLite files against SQLite itself: whatever it writes, the reader gives back
 * the same rows. Page sizes, rows over several pages, deleted rows, columns added later, every kind of
 * number, and files that are damaged. And the kept Loop fixture is still what its maker makes.
 */
// it/expect are bun globals, typed here through @types/jest.
import {Database} from 'bun:sqlite';
import {readFileSync} from 'node:fs';
import {openSqlite} from '../../src/data/backup/loop/sqliteReader';
import {readLoopBackup} from '../../src/data/backup/loop/loopHabits';
import {FIXTURE, makeLoopFile} from './loopFile';

/** The same row as SQLite gives it, with the reader's lower-case names and a blob as null. */
const asRead = (row: unknown) =>
  Object.fromEntries(
    Object.entries(row as Record<string, unknown>).map(([name, value]) => [
      name.toLowerCase(),
      value instanceof Uint8Array ? null : value,
    ]),
  );

const VALUES: Array<string | number | null | Uint8Array> = [
  null,
  0,
  1,
  -1,
  127,
  128,
  -128,
  -129,
  32_767,
  -32_768,
  8_388_607,
  -8_388_608,
  2_147_483_647,
  -2_147_483_648,
  140_737_488_355_327,
  -140_737_488_355_328,
  9_007_199_254_740_991,
  -9_007_199_254_740_991,
  0.5,
  -2.25,
  1e300,
  '',
  'plain',
  'ёлка 🎄 日本',
  'x'.repeat(5_000),
  new Uint8Array([1, 2, 3]),
];

for (const pageSize of [512, 1024, 4096, 65_536]) {
  it(`reads every kind of value, at a page size of ${pageSize}`, () => {
    const db = new Database(':memory:');
    db.exec(`PRAGMA page_size = ${pageSize}`);
    db.exec(
      'CREATE TABLE "Mixed" (id INTEGER PRIMARY KEY, "some value", other TEXT DEFAULT (\'a,b\'), CHECK (id > 0))',
    );
    const insert = db.prepare('INSERT INTO Mixed VALUES (?, ?, ?)');
    for (let i = 1; i <= 1_500; i++) {
      insert.run(i * 3, VALUES[i % VALUES.length] ?? null, i % 7 === 0 ? 'y'.repeat(i) : String(i));
    }
    db.exec('DELETE FROM Mixed WHERE id % 5 = 0');
    const read = openSqlite(db.serialize())('mixed');
    const rows = db.query('SELECT * FROM Mixed ORDER BY id').all().map(asRead);
    expect(rows.length).toBeGreaterThan(1_000);
    expect(read?.map(row => ({id: row['id'], 'some value': row['some value'], other: row['other']}))).toEqual(
      rows as never,
    );
    db.close();
  });
}

it('a column added after a row was written is missing from it, and an unknown table is null', () => {
  const db = new Database(':memory:');
  db.exec('CREATE TABLE a (x INTEGER)');
  db.exec('INSERT INTO a VALUES (1)');
  db.exec('ALTER TABLE a ADD COLUMN later TEXT');
  db.exec("INSERT INTO a VALUES (2, 'new')");
  const open = openSqlite(db.serialize());
  expect(open('A')).toEqual([
    {x: 1, later: undefined},
    {x: 2, later: 'new'},
  ]);
  expect(open('b')).toBeNull();
  db.close();
});

it('a file cut short or with bytes changed is either read or refused, never a crash or an endless loop', () => {
  const whole = makeLoopFile();
  const refused = new Set<string>();
  // A fixed sequence: the same damage on every run.
  let seed = 7;
  const next = (below: number) => (seed = (seed * 48_271) % 2_147_483_647) % below;
  for (let i = 0; i < 400; i++) {
    const bytes = i % 4 === 0 ? whole.slice(0, next(whole.length)) : whole.slice();
    for (let change = 0; change < 3 && bytes.length > 0; change++) {
      bytes[next(bytes.length)] = next(256);
    }
    const result = readLoopBackup(Buffer.from(bytes).toString('base64'));
    if (!result.ok) {
      refused.add(result.reason);
      expect((result.cause as Error | undefined)?.name ?? 'SqliteFileError').toBe('SqliteFileError');
    }
  }
  expect([...refused].sort()).toEqual(['damaged', 'notLoop']);
});

it('the kept fixture is what the maker makes', () => {
  const read = (bytes: Uint8Array) => readLoopBackup(Buffer.from(bytes).toString('base64'));
  const kept = read(readFileSync(FIXTURE));
  expect(kept.ok).toBe(true);
  expect(kept).toEqual(read(makeLoopFile(4096)));
});
