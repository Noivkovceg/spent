/**
 * The SQLite reader's refusals, on the kept Loop fixture with bytes changed by hand. That it reads what
 * SQLite writes, whatever the page size, is checked against SQLite itself in
 * __tests__/sqlite/sqliteReader.bun.test.ts.
 */
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {SqliteFileError, openSqlite} from '../../../../../src/data/backup/loop/sqliteReader';

const FILE = readFileSync(join(__dirname, '..', '..', '..', '..', 'fixtures', 'loop', 'loop-backup.db'));
const PAGE = 512;
const withBytes = (changes: Record<number, number>): Uint8Array => {
  const bytes = Uint8Array.from(FILE);
  for (const [offset, value] of Object.entries(changes)) {
    bytes[Number(offset)] = value;
  }
  return bytes;
};
/** Why a file is refused, or null when both of Loop's tables were read. */
const refusal = (bytes: Uint8Array): string | null => {
  try {
    const open = openSqlite(bytes);
    open('Habits');
    open('Repetitions');
    return null;
  } catch (error) {
    return error instanceof SqliteFileError ? `${error.reason}: ${error.message}` : `other: ${String(error)}`;
  }
};
const pageOfType = (type: number): number => {
  for (let page = 1; page * PAGE < FILE.length; page++) {
    if (FILE[page * PAGE] === type) {
      return page * PAGE;
    }
  }
  throw new Error(`the fixture has no page of type ${type}`);
};

it('reads the tables by name in any case; one that is not there is null', () => {
  const open = openSqlite(FILE);
  expect(open('HABITS')?.map(row => row['name'])).toEqual(['Read ёлка', 'Run', 'Kilometres']);
  expect(open('repetitions')).toHaveLength(207);
  expect(open('nothing')).toBeNull();
  expect(refusal(FILE)).toBeNull();
});

it('refuses what is not SQLite, and headers that cannot be', () => {
  expect(refusal(new Uint8Array(200))).toMatch(/^notSqlite/);
  expect(refusal(FILE.subarray(0, 60))).toMatch(/^notSqlite/);
  expect(refusal(withBytes({16: 3, 17: 7}))).toMatch(/^damaged.*page size/);
  expect(refusal(withBytes({20: 200}))).toMatch(/^damaged.*page size/);
  expect(refusal(withBytes({59: 2}))).toMatch(/^damaged.*UTF-8/);
});

it('refuses pages that lead out of the file, round in a circle, or to something else', () => {
  const interior = pageOfType(0x05);
  expect(refusal(withBytes({[interior + 8]: 0x7f}))).toMatch(/^damaged.*page \d+ of/);
  // Its last child is itself.
  const own = interior / PAGE + 1;
  expect(refusal(withBytes({[interior + 8]: 0, [interior + 9]: 0, [interior + 10]: 0, [interior + 11]: own}))).toMatch(
    /^damaged.*comes twice/,
  );
  expect(refusal(withBytes({[interior]: 0x0a}))).toMatch(/^damaged.*not part of a table/);
});

it('refuses a file that ends too early', () => {
  expect(refusal(FILE.subarray(0, FILE.length - 3 * PAGE))).toMatch(/^damaged/);
});

it('letters that are cut off read as the replacement character, and the rest still stands', () => {
  const letter = FILE.indexOf('ё', 0, 'utf8');
  const [first] = openSqlite(withBytes({[letter + 1]: 0x41}))('Habits') ?? [];
  expect(first?.['name']).toBe('Read \uFFFDAлка');
});

it('reads or refuses a file with any one byte wrong, and never fails in another way', () => {
  const answers = new Set<string>();
  for (let offset = 0; offset < FILE.length; offset += 7) {
    for (const value of [0x00, 0x7f, 0xff]) {
      answers.add(refusal(withBytes({[offset]: value}))?.replace(/\d+/g, 'n') ?? 'read');
    }
  }
  expect([...answers].filter(answer => !/^(read$|damaged|notSqlite)/.test(answer))).toEqual([]);
  expect([...answers]).toEqual(expect.arrayContaining(['read', 'damaged: SQLite file: read past the end']));
});
