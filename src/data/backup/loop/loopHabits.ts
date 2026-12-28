import {SqliteFileError, openSqlite, type SqliteRow, type SqliteValue} from './sqliteReader';
import {bytesOfBase64} from './base64Bytes';
import {dayOfNumber} from '../../../domain/dayNumber';
import {MAX_NOTE, MAX_TEXT} from '../../../domain/limits';
import {DAY_MS} from '../../../domain/time';
import {EVERY_DAY, NO_DAYS, bitOf, type Weekday, type WeekdayBits} from '../../../domain/weekdays';
import type {HabitData, HabitEntryData} from '../../../domain/habits';

/**
 * Loop Habit Tracker's full backup as this app's habits. The file is Loop's own database: `Habits`, and
 * `Repetitions` with a row for each day something was said about. Older versions lack the newer columns.
 */

export interface LoopHabit {
  fields: Pick<
    HabitData,
    | 'title'
    | 'question'
    | 'note'
    | 'kind'
    | 'unit'
    | 'target'
    | 'targetKind'
    | 'times'
    | 'perDays'
    | 'color'
    | 'reminderMinute'
    | 'reminderDays'
  >;
  archived: boolean;
  /** Oldest first, one a day. */
  days: Array<Pick<HabitEntryData, 'day' | 'state' | 'value' | 'note'>>;
}

export type LoopRead =
  | {ok: true; habits: LoopHabit[]}
  /** `csvExport`: Loop's other export, a zip of tables; `notLoop`: some other file; `damaged`: cannot be read. */
  | {ok: false; reason: 'csvExport' | 'notLoop' | 'damaged'; cause?: unknown};

/** Loop's twenty colours, by number, as the nearest of the category colours (categoryColors.json). */
const COLORS = [
  '#D25555', // red
  '#BF6B30', // deep orange
  '#BF6B30', // orange
  '#A67C20', // amber
  '#A67C20', // yellow
  '#7D8225', // lime
  '#6E8E55', // light green
  '#4D8D50', // green
  '#3D9960', // teal
  '#3D9090', // cyan
  '#4588BB', // light blue
  '#4588BB', // blue
  '#5585A5', // indigo
  '#9575B8', // deep purple
  '#A870A8', // purple
  '#D05080', // pink
  '#8A7D72', // brown
  '#758595', // dark grey
  '#758595', // grey
  '#758595', // light grey
] as const;
/** For a colour number of Loop's oldest versions, which stored the colour itself. */
const OTHER_COLOR = '#4588BB';

/** What a day's number means. A number habit has thousandths of its unit instead, but for `SKIPPED`. */
const SKIPPED = 3;
const DONE = 2;
const DONE_BY_RHYTHM = 1;
const NO = 0;
const THOUSANDTHS = 1000;

const text = (value: SqliteValue | undefined, most: number): string =>
  typeof value === 'string' ? value.trim().slice(0, most) : '';
const number = (value: SqliteValue | undefined, otherwise: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : otherwise;
const wholeFrom1 = (value: SqliteValue | undefined): number => Math.max(1, Math.round(number(value, 1)));

/** Loop's weekdays begin with Saturday in the first bit; ours with Sunday. */
const weekdaysOf = (packed: number): WeekdayBits =>
  ([0, 1, 2, 3, 4, 5, 6] as const).reduce(
    (days, i) => (Math.floor(packed / 2 ** i) % 2 === 1 ? days + bitOf(((i + 6) % 7) as Weekday) : days), // a remainder of 7
    NO_DAYS,
  );

const reminderOf = (row: SqliteRow): Pick<HabitData, 'reminderMinute' | 'reminderDays'> => {
  const hour = number(row['reminder_hour'], -1);
  const minute = number(row['reminder_min'], 0);
  const days = weekdaysOf(number(row['reminder_days'], EVERY_DAY));
  const isTime =
    Number.isInteger(hour) && hour >= 0 && hour < 24 && Number.isInteger(minute) && minute >= 0 && minute < 60;
  return isTime && days !== NO_DAYS
    ? {reminderMinute: hour * 60 + minute, reminderDays: days}
    : {reminderMinute: null, reminderDays: EVERY_DAY};
};

const fieldsOf = (row: SqliteRow, place: number): LoopHabit['fields'] => {
  const isNumber = row['type'] === 1;
  const [times, perDays] = [wholeFrom1(row['freq_num']), wholeFrom1(row['freq_den'])];
  // "7 times in 7 days" is every day.
  const daily = !isNumber && times >= perDays;
  // Before there was a question of its own, the description was the question.
  const hasQuestion = row['question'] !== undefined;
  const question = text(hasQuestion ? row['question'] : row['description'], MAX_TEXT);
  return {
    title: text(row['name'], MAX_TEXT) || question || `#${place}`,
    question,
    note: hasQuestion ? text(row['description'], MAX_NOTE) : '',
    kind: isNumber ? 'number' : 'yesNo',
    unit: text(row['unit'], MAX_TEXT),
    target: isNumber ? Math.max(0, number(row['target_value'], 0)) : 1,
    targetKind: isNumber && row['target_type'] === 1 ? 'atMost' : 'atLeast',
    // A number habit asks for its target once in so many days.
    times: isNumber || daily ? 1 : times,
    perDays: daily ? 1 : perDays,
    color: COLORS[number(row['color'], -1)] ?? OTHER_COLOR,
    ...reminderOf(row),
  };
};

type Said = Pick<HabitEntryData, 'state' | 'value'>;

/** What one stored number says about a day; null when it says nothing. */
const saidBy = (value: number, {kind, perDays}: LoopHabit['fields']): Said | null => {
  if (value === SKIPPED) {
    return {state: 'skipped', value: 0};
  }
  if (kind === 'number') {
    return value >= 0 ? {state: 'done', value: value / THOUSANDTHS} : null;
  }
  // Loop itself filled in the days between; this app works those out from the ticks, so they are not
  // ticks here. A daily habit has no such days: there it can only be a tick.
  if (value === DONE || (value === DONE_BY_RHYTHM && perDays === 1)) {
    return {state: 'done', value: 1};
  }
  return value === NO ? {state: 'missed', value: 0} : null;
};

const daysOf = (rows: readonly SqliteRow[], fields: LoopHabit['fields']): LoopHabit['days'] => {
  // By day: if a day is there twice, the later row is what Loop shows.
  const days = new Map<number, LoopHabit['days'][number]>();
  for (const row of rows) {
    const at = number(row['timestamp'], Number.NaN);
    const said = saidBy(number(row['value'], -1), fields);
    const day = Math.floor(at / DAY_MS);
    // Past the year 9999 a day is not four digits, and no backup has one.
    if (said && day >= 0 && day < 2_932_896) {
      days.set(day, {day: dayOfNumber(day), ...said, note: text(row['notes'], MAX_NOTE)});
    }
  }
  return [...days].sort(([a], [b]) => a - b).map(([, entry]) => entry);
};

/** What Loop's backup holds, its habits in Loop's order. Reads only; nothing is changed. */
export const readLoopBackup = (base64: string): LoopRead => {
  const bytes = bytesOfBase64(base64);
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    return {ok: false, reason: 'csvExport'}; // "PK": a zip
  }
  try {
    const tableOf = openSqlite(bytes);
    const habits = tableOf('Habits');
    const repetitions = tableOf('Repetitions');
    if (!habits || !repetitions) {
      return {ok: false, reason: 'notLoop'};
    }
    const byHabit = new Map<SqliteValue | undefined, SqliteRow[]>();
    for (const row of repetitions) {
      const rows = byHabit.get(row['habit']);
      if (rows) {
        rows.push(row);
      } else {
        byHabit.set(row['habit'], [row]);
      }
    }
    return {
      ok: true,
      habits: habits
        .sort((a, b) => number(a['position'], 0) - number(b['position'], 0))
        .map((row, i) => {
          const fields = fieldsOf(row, i + 1);
          return {
            fields,
            archived: number(row['archived'], 0) !== 0,
            days: daysOf(byHabit.get(row['id']) ?? [], fields),
          };
        }),
    };
  } catch (cause) {
    const notSqlite = cause instanceof SqliteFileError && cause.reason === 'notSqlite';
    return {ok: false, reason: notSqlite ? 'notLoop' : 'damaged', cause};
  }
};
