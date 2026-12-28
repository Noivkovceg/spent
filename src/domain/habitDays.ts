import {dayNumberOf, dayOfNumber} from './dayNumber';
import {isKept, type HabitData, type HabitEntryData} from './habits';
import {daysIn, periodFor, periodKeyOf} from './period';
import type {IsoDay} from './types';

/**
 * A habit's days in a row, each with how it reads once the habit's rhythm is known, the way Loop Habit
 * Tracker reads them: after the third of "3 times in 7 days" the days in between count as kept too.
 */

export type HabitRule = Pick<HabitData, 'kind' | 'target' | 'targetKind' | 'times' | 'perDays'>;
export type HabitSaid = Pick<HabitEntryData, 'day' | 'state' | 'value'>;

/**
 * - `done`: kept by what was done that day;
 * - `between`: nothing needed that day, enough was done around it;
 * - `short`: something was done, but not enough of it (or too much);
 * - `skipped` and `missed`: said so; `none`: nothing was said.
 */
export type DayMark = 'done' | 'between' | 'short' | 'skipped' | 'missed' | 'none';

export interface HabitDays {
  /** The first day, as a day number (`dayNumber.ts`); the days follow one another from here. */
  first: number;
  marks: readonly DayMark[];
  /** What a number habit had each day; 1 for a yes. */
  amounts: readonly number[];
}

/** A stretch of days one round of a habit covers, both ends in it. `last` is the day the round was full. */
interface Round {
  begin: number;
  last: number;
  end: number;
}

/** How many days a round has: as said, but "in 30 days" means a month, whatever its length. */
const roundLength = (perDays: number, begin: number): number => {
  if (perDays !== 30 && perDays !== 31) {
    return perDays;
  }
  const lengthOf = (dayNumber: number): number => daysIn(periodFor(periodKeyOf(dayOfNumber(dayNumber))));
  const length = lengthOf(begin);
  // Begun on a month's last day, it runs over the month after.
  return Number(dayOfNumber(begin).slice(8, 10)) === length ? lengthOf(begin + 1) : length;
};

/** The rounds the ticked days (in order) fill, oldest first. */
const roundsOf = (ticks: readonly number[], times: number, perDays: number): Round[] => {
  const rounds: Round[] = [];
  for (let i = 0; i + times <= ticks.length; i++) {
    const begin = ticks[i] as number; // both indexes are within the list, by the loop's bounds
    const last = ticks[i + times - 1] as number;
    const length = roundLength(perDays, begin);
    if (last - begin < length) {
      rounds.push({begin, last, end: begin + length - 1});
    }
  }
  // Where two rounds overlap, the older one is moved back as far as it can go without leaving its own
  // ticks out, so doing it a day early never opens a gap.
  for (let i = rounds.length - 2; i >= 0; i--) {
    const round = rounds[i] as Round;
    const next = rounds[i + 1] as Round;
    if (round.end >= next.begin) {
      const shift = Math.min(round.end - round.last, round.end - next.begin + 1);
      rounds[i] = {...round, begin: round.begin - shift, end: round.end - shift};
    }
  }
  return rounds;
};

const markYesNo = (rule: HabitRule, said: ReadonlyMap<number, HabitSaid>, until: number): HabitDays => {
  const numbers = [...said.keys()].sort((a, b) => a - b);
  const ticks = numbers.filter(n => said.get(n)?.state === 'done');
  const rounds = roundsOf(ticks, rule.times, rule.perDays);
  const first = rounds.reduce((least, round) => Math.min(least, round.begin), numbers[0] ?? until);
  const marks = Array.from<DayMark>({length: until - first + 1}).fill('none');
  const amounts = Array.from<number>({length: marks.length}).fill(0);
  for (const {begin, end} of rounds) {
    marks.fill('between', begin - first, Math.min(end, until) - first + 1);
  }
  for (const [n, {state}] of said) {
    const at = n - first;
    if (state === 'done') {
      marks[at] = 'done';
      amounts[at] = 1;
    } else if (state === 'skipped' || marks[at] === 'none') {
      marks[at] = state;
    }
  }
  return {first, marks, amounts};
};

/** A number is wanted once every `perDays` days, so each day looks at what the days up to it had. */
const markNumber = (rule: HabitRule, said: ReadonlyMap<number, HabitSaid>, until: number): HabitDays => {
  const first = Math.min(...said.keys());
  const amounts = Array.from({length: until - first + 1}, (_, at) => {
    const entry = said.get(first + at);
    return entry?.state === 'done' ? entry.value : 0;
  });
  let sum = 0;
  const marks = amounts.map((amount, at): DayMark => {
    sum += amount - (amounts[at - rule.perDays] ?? 0);
    const state = said.get(first + at)?.state;
    if (state === 'done') {
      // Fractions added and taken off again leave a trace: rounded, so 0.1 + 0.2 reaches 0.3.
      return isKept(rule, {state, value: Math.round(sum * 1e6) / 1e6}) ? 'done' : 'short';
    }
    if (state !== undefined) {
      return state;
    }
    return rule.perDays > 1 && rule.targetKind === 'atLeast' && isKept(rule, {state: 'done', value: sum})
      ? 'between'
      : 'none';
  });
  return {first, marks, amounts};
};

/** The habit's days from the first anything was said about to `until`. Null when nothing was said by then. */
export const habitDays = (rule: HabitRule, entries: readonly HabitSaid[], until: IsoDay): HabitDays | null => {
  const last = dayNumberOf(until);
  const said = new Map(
    entries.filter(entry => entry.day <= until).map(entry => [dayNumberOf(entry.day), entry] as const),
  );
  if (said.size === 0) {
    return null;
  }
  return rule.kind === 'yesNo' ? markYesNo(rule, said, last) : markNumber(rule, said, last);
};

/** How `day` reads; `none` outside the days known. */
export const markOn = (days: HabitDays | null, day: IsoDay): DayMark =>
  days?.marks[dayNumberOf(day) - days.first] ?? 'none';

/** Whether a mark counts as kept. */
export const isKeptMark = (mark: DayMark): boolean => mark === 'done' || mark === 'between';

/** A habit on one day, as a list of what is still to do sees it. */
export interface HabitOnDay {
  mark: DayMark;
  /** It belongs on that day's list: something was said about it, or something is still wanted. */
  due: boolean;
  /** Still to do. */
  left: boolean;
}

/** How a habit stands on `day`, going by what was said up to then. `entries` may hold only the last `lookBack` days. */
export const habitOnDay = (rule: HabitRule, entries: readonly HabitSaid[], day: IsoDay): HabitOnDay => {
  const mark = markOn(habitDays(rule, entries, day), day);
  const said = entries.some(entry => entry.day === day);
  const overLimit = mark === 'short' && rule.targetKind === 'atMost';
  return {mark, due: said || mark !== 'between', left: (mark === 'none' || mark === 'short') && !overLimit};
};

/** How many days before a day can still decide how it reads: two rounds, for one may have been moved back. */
export const lookBack = (rule: Pick<HabitData, 'perDays'>): number => 2 * rule.perDays + 1;
