/**
 * Reads the tables of a SQLite database file (https://sqlite.org/fileformat2.html), nothing else: no
 * queries, no indexes, no writing. Enough to bring in another app's backup without any native code.
 *
 * The file comes from outside, so nothing in it is trusted: a page number, a length or an offset that
 * leads out of the file, and a page met twice, end the reading with SqliteFileError.
 */

/** Not a SQLite file, or one that is damaged. */
export class SqliteFileError extends Error {
  readonly reason: 'notSqlite' | 'damaged';
  constructor(reason: 'notSqlite' | 'damaged', detail: string) {
    super(`SQLite file: ${detail}`);
    this.name = 'SqliteFileError';
    this.reason = reason;
  }
}

/** A stored value; a blob is not needed by any reader and comes as null. */
export type SqliteValue = string | number | null;
/** One row by column name. A column added to the table after the row was written is missing. */
export type SqliteRow = Readonly<Record<string, SqliteValue | undefined>>;

const MAGIC = 'SQLite format 3\0';
const HEADER_BYTES = 100;
const LEAF = 0x0d;
const INTERIOR = 0x05;

const damaged = (detail: string): SqliteFileError => new SqliteFileError('damaged', detail);

/** UTF-8 to text. By hand: Hermes has no TextDecoder. A broken sequence reads as the replacement character. */
const textOf = (bytes: Uint8Array): string => {
  const units: string[] = [];
  let at = 0;
  while (at < bytes.length) {
    const lead = bytes[at++] as number; // inside the loop's bound
    const extra = lead < 0x80 ? 0 : lead >= 0xf0 ? 3 : lead >= 0xe0 ? 2 : lead >= 0xc0 ? 1 : -1;
    let code = extra === 0 ? lead : extra === 3 ? lead % 8 : extra === 2 ? lead % 16 : lead % 32;
    let whole = extra >= 0 && lead < 0xf8;
    for (let i = 0; whole && i < extra; i++) {
      const next = bytes[at];
      if (next === undefined || next < 0x80 || next >= 0xc0) {
        whole = false;
      } else {
        code = code * 64 + (next % 64);
        at++;
      }
    }
    units.push(String.fromCodePoint(whole && code <= 0x10ffff ? code : 0xfffd));
  }
  return units.join('');
};

/** A file's bytes with bounds checked on every read. */
class Pages {
  readonly pageSize: number;
  readonly count: number;
  /** A page's bytes in use: some files keep a few at each page's end for themselves. */
  readonly usable: number;
  private readonly bytes: Uint8Array;
  private readonly view: DataView;

  constructor(bytes: Uint8Array) {
    const magic = String.fromCharCode(...bytes.subarray(0, MAGIC.length));
    if (bytes.length < HEADER_BYTES || magic !== MAGIC) {
      throw new SqliteFileError('notSqlite', 'no SQLite header');
    }
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const size = this.view.getUint16(16);
    this.pageSize = size === 1 ? 65_536 : size;
    this.usable = this.pageSize - this.view.getUint8(20);
    if (this.pageSize < 512 || !Number.isInteger(Math.log2(this.pageSize)) || this.usable < 480) {
      throw damaged('impossible page size');
    }
    if (this.view.getUint32(56) > 1) {
      throw damaged('text is not UTF-8');
    }
    this.count = Math.floor(bytes.length / this.pageSize);
  }

  /** Where page `number` (from 1) begins. */
  startOf(number: number): number {
    if (!Number.isInteger(number) || number < 1 || number > this.count) {
      throw damaged(`page ${number} of ${this.count}`);
    }
    return (number - 1) * this.pageSize;
  }

  uint(offset: number, size: 1 | 2 | 4): number {
    if (offset < 0 || offset + size > this.bytes.length) {
      throw damaged('read past the end');
    }
    return size === 1
      ? this.view.getUint8(offset)
      : size === 2
        ? this.view.getUint16(offset)
        : this.view.getUint32(offset);
  }

  slice(offset: number, length: number): Uint8Array {
    if (offset < 0 || length < 0 || offset + length > this.bytes.length) {
      throw damaged('read past the end');
    }
    return this.bytes.subarray(offset, offset + length);
  }
}

/** A number of one to nine bytes, seven bits in each but the ninth, and where it ends. */
const varint = (bytes: Uint8Array, start: number): {value: number; end: number} => {
  let value = 0;
  for (let i = 0; i < 9; i++) {
    const byte = bytes[start + i];
    if (byte === undefined) {
      throw damaged('a number is cut off');
    }
    if (i === 8) {
      value = value * 256 + byte;
    } else {
      value = value * 128 + (byte % 128);
    }
    if (byte < 128 || i === 8) {
      // Nine bytes hold a negative number; no length, row number or date here is one.
      return {value, end: start + i + 1};
    }
  }
  throw damaged('a number is too long');
};

/** A cell's record, put together again when it runs over onto further pages. */
const payloadOf = (pages: Pages, offset: number, length: number): Uint8Array => {
  const most = pages.usable - 35;
  if (length <= most) {
    return pages.slice(offset, length);
  }
  if (length > pages.count * pages.pageSize) {
    throw damaged('a record is longer than the file');
  }
  const least = Math.floor(((pages.usable - 12) * 32) / 255) - 23;
  const onPages = pages.usable - 4;
  const wanted = least + ((length - least) % onPages);
  const local = wanted <= most ? wanted : least;
  const whole = new Uint8Array(length);
  whole.set(pages.slice(offset, local));
  let filled = local;
  let next = pages.uint(offset + local, 4);
  while (filled < length) {
    const start = pages.startOf(next);
    const part = Math.min(onPages, length - filled);
    whole.set(pages.slice(start + 4, part), filled);
    filled += part;
    next = pages.uint(start, 4);
  }
  return whole;
};

/** How many bytes a value of each kind takes. */
const sizeOf = (type: number): number =>
  type >= 12 ? Math.floor((type - 12) / 2) : ([0, 1, 2, 3, 4, 6, 8, 8, 0, 0][type] ?? 0);

const valueOf = (type: number, bytes: Uint8Array): SqliteValue => {
  if (type === 0) {
    return null;
  }
  if (type === 8 || type === 9) {
    return type - 8;
  }
  if (type === 7) {
    return new DataView(bytes.buffer, bytes.byteOffset, 8).getFloat64(0);
  }
  if (type >= 12) {
    return type % 2 === 1 ? textOf(bytes) : null;
  }
  // A whole number, big end first; the first bit is its sign. A negative one is read by its complement:
  // eight bytes less 2^64 would lose the last digits.
  const negative = (bytes[0] ?? 0) >= 128;
  let value = 0;
  for (const byte of bytes) {
    value = value * 256 + (negative ? 255 - byte : byte);
  }
  return negative ? -value - 1 : value;
};

const recordOf = (payload: Uint8Array): SqliteValue[] => {
  const header = varint(payload, 0);
  const values: SqliteValue[] = [];
  let at = header.end;
  let body = header.value;
  while (at < header.value) {
    const type = varint(payload, at);
    const size = sizeOf(type.value);
    if (body + size > payload.length) {
      throw damaged('a value is cut off');
    }
    values.push(valueOf(type.value, payload.subarray(body, body + size)));
    at = type.end;
    body += size;
  }
  return values;
};

/** Every row of the table whose first page is `root`, in row number order. */
const rowsUnder = (pages: Pages, root: number): Array<{rowid: number; values: SqliteValue[]}> => {
  const rows: Array<{rowid: number; values: SqliteValue[]}> = [];
  const seen = new Set<number>();
  // The pages still to read, the next one last: no recursion, whatever the file says.
  const waiting = [root];
  for (let page = waiting.pop(); page !== undefined; page = waiting.pop()) {
    if (seen.has(page)) {
      throw damaged(`page ${page} comes twice`);
    }
    seen.add(page);
    const start = pages.startOf(page);
    // The file's own header stands before the first page's.
    const head = page === 1 ? HEADER_BYTES : 0;
    const type = pages.uint(start + head, 1);
    const cells = pages.uint(start + head + 3, 2);
    if (type !== LEAF && type !== INTERIOR) {
      throw damaged(`page ${page} is not part of a table`);
    }
    const pointers = start + head + (type === LEAF ? 8 : 12);
    const cellAt = (i: number): number => start + pages.uint(pointers + 2 * i, 2);
    if (type === INTERIOR) {
      waiting.push(pages.uint(start + head + 8, 4));
      for (let i = cells - 1; i >= 0; i--) {
        waiting.push(pages.uint(cellAt(i), 4));
      }
      continue;
    }
    for (let i = 0; i < cells; i++) {
      const offset = cellAt(i);
      // Two numbers of nine bytes at most; near the file's end there may be fewer bytes left.
      const front = pages.slice(offset, Math.min(18, pages.count * pages.pageSize - offset));
      const length = varint(front, 0);
      const rowid = varint(front, length.end);
      rows.push({rowid: rowid.value, values: recordOf(payloadOf(pages, offset + rowid.end, length.value))});
    }
  }
  return rows;
};

/** The parts of a CREATE TABLE between its brackets, split at the commas that are not inside others. */
const partsOf = (sql: string): string[] => {
  const inside = sql.slice(sql.indexOf('(') + 1, sql.lastIndexOf(')'));
  const parts = [''];
  let depth = 0;
  let quote = '';
  for (const char of inside) {
    if (quote) {
      quote = char === quote ? '' : quote;
    } else if (char === "'" || char === '"' || char === '`') {
      quote = char;
    } else if (char === '(') {
      depth++;
    } else if (char === ')') {
      depth--;
    } else if (char === ',' && depth === 0) {
      parts.push('');
      continue;
    }
    parts[parts.length - 1] += char;
  }
  return parts.map(part => part.trim());
};

/** A table's columns as its CREATE TABLE names them; `isRowid` for the one that is the row number itself. */
const columnsOf = (sql: string): Array<{name: string; isRowid: boolean}> =>
  partsOf(sql)
    .filter(part => part !== '' && !/^(primary|unique|check|foreign|constraint)\b/i.test(part))
    .map(part => {
      const [, quoted, plain] = /^(?:["`[]([^"`\]]*)["`\]]|(\S+))/.exec(part) ?? [];
      return {
        name: (quoted ?? plain ?? '').toLowerCase(),
        isRowid: /^\S+\s+integer\s+primary\s+key/i.test(part),
      };
    });

/**
 * Opens a SQLite file. The answer reads one table by its name (any case): its rows with their columns
 * by lower-case name, or null when the file has no such table.
 */
export const openSqlite = (bytes: Uint8Array): ((table: string) => SqliteRow[] | null) => {
  const pages = new Pages(bytes);
  // The first page lists what the file holds: type, name, tbl_name, rootpage, sql.
  const tables = rowsUnder(pages, 1).filter(({values}) => values[0] === 'table');
  return table => {
    const entry = tables.find(({values}) => String(values[1]).toLowerCase() === table.toLowerCase());
    const [, , , root, sql] = entry?.values ?? [];
    if (typeof root !== 'number' || typeof sql !== 'string') {
      return null;
    }
    const columns = columnsOf(sql);
    return rowsUnder(pages, root).map(({rowid, values}) =>
      Object.fromEntries(columns.map(({name, isRowid}, i) => [name, isRowid ? rowid : values[i]])),
    );
  };
};
