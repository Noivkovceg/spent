import {momentOfMinute} from './blocks';
import {sumAmounts} from './money';
import {HOUR_MS, MINUTE_MS, daySpan, overlapMs, type Span} from './time';
import type {IsoDay} from './types';

/**
 * Where everything stands on a day's time line. All of it is worked out here, once, from moments: the
 * screen only draws. A time line is a stretch of time (`window`) at so many points an hour, so the
 * night the clocks change is simply 23 or 25 hours tall.
 */
export interface TimeScale {
  window: Span;
  /** How tall an hour is. */
  hour: number;
}

/** How far down the line a moment stands. */
export const topOf = (moment: number, {window, hour}: TimeScale): number => ((moment - window.start) / HOUR_MS) * hour;

export const heightOf = (scale: TimeScale): number => topOf(scale.window.end, scale);

/** Every full hour from the start of the window, its end left out; or every so many ms, where there is room for more. */
export const hourMarks = (window: Span, step = HOUR_MS): number[] =>
  Array.from({length: Math.ceil((window.end - window.start) / step)}, (_, i) => window.start + i * step);

/** The minute of its local day a moment is on, 0 to 1439. */
export const minuteOf = (moment: number): number => {
  const at = new Date(moment);
  return at.getHours() * 60 + at.getMinutes();
};

/** Taps land on a quarter of an hour. */
const TAP_STEP = 15 * MINUTE_MS;

/** The moment a tap at `y` means: the quarter of an hour it fell in. */
export const momentAt = (y: number, {window, hour}: TimeScale): number => {
  const into = Math.floor(((y / hour) * HOUR_MS) / TAP_STEP) * TAP_STEP;
  return window.start + Math.min(Math.max(into, 0), window.end - window.start - TAP_STEP);
};

/** A stretch of time as it stands on the line. */
interface Standing {
  top: number;
  height: number;
  /** It began before the line does, or goes on after it: there it is drawn with a flat edge. */
  fromBefore: boolean;
  goesOn: boolean;
}

/** `span` on the line, at least `least` tall and never past the end; null when none of it is there. */
const standingOf = (span: Span, scale: TimeScale, least: number): Standing | null => {
  const {window} = scale;
  // A timer started this very moment has no length yet, and is there all the same.
  if (span.end < window.start || span.start >= window.end || (span.end === window.start && span.start < span.end)) {
    return null;
  }
  const start = Math.max(span.start, window.start);
  const height = Math.max(((Math.min(span.end, window.end) - start) / HOUR_MS) * scale.hour, least);
  return {
    top: Math.max(0, Math.min(topOf(start, scale), heightOf(scale) - height)),
    height,
    fromBefore: span.start < window.start,
    goesOn: span.end > window.end,
  };
};

export type LaidBand<T> = Standing & {
  about: T;
  /** How long the whole block is, both sides of midnight, without what cuts into it (lunch in work). */
  length: number;
};

/** The time blocks as bands. They never overlap (placeBlocks), so each only needs its place. */
export const layOutBands = <T extends Span & {wholeStart: number; wholeEnd: number}>(
  blocks: readonly T[],
  scale: TimeScale,
): LaidBand<T>[] =>
  blocks.flatMap(about => {
    const standing = standingOf(about, scale, 0);
    const whole = {start: about.wholeStart, end: about.wholeEnd};
    // Another piece of the same block is no cut in it.
    const cuts = blocks.filter(other => other.wholeStart !== whole.start || other.wholeEnd !== whole.end);
    const cut = cuts.reduce((sum, other) => sum + overlapMs(other, whole), 0);
    return standing ? [{...standing, about, length: whole.end - whole.start - cut}] : [];
  });

/** A card on the line: something done, or something planned. Cards never cover each other. */
export interface LaidCard<T> extends Standing {
  about: T;
  /** Where it begins across the line, and how much of it it takes, as shares of the line's width. */
  left: number;
  width: number;
}

/** Two cards that meet are not at the same time. */
const TOUCHING = 1;
/** Beside something this many times longer, short things take the narrower column. */
const SHORT = 4;
const NARROW_COLUMN = 0.6;

interface Laying<T> extends Standing {
  about: T;
  column: number;
  ms: number;
}

const lieTogether = (a: Standing, b: Standing): boolean =>
  a.top < b.top + b.height - TOUCHING && b.top < a.top + a.height - TOUCHING;

/** Cards that follow from one another, side by side: each as wide as the columns beside it are free. */
const spreadOut = <T>(group: ReadonlyArray<Laying<T>>): LaidCard<T>[] => {
  const longest = Math.max(...group.map(card => card.ms));
  const columns = Array.from({length: Math.max(...group.map(card => card.column)) + 1}, (_, column) =>
    group.every(card => card.column !== column || card.ms * SHORT <= longest) ? NARROW_COLUMN : 1,
  );
  const total = columns.reduce((sum, width) => sum + width, 0);
  const edge = (column: number): number => columns.slice(0, column).reduce((sum, width) => sum + width, 0) / total;
  return group.map(card => {
    const beside = group.filter(other => other.column > card.column && lieTogether(card, other));
    const until = Math.min(columns.length, ...beside.map(other => other.column));
    const {about, top, height, fromBefore, goesOn} = card;
    const left = edge(card.column);
    return {about, top, height, fromBefore, goesOn, left, width: edge(until) - left};
  });
};

/**
 * Lays the cards of a day out. Those at the same time stand side by side, each with a column of its own,
 * and one with nothing beside it is as wide as the line. `least` is the height of one line of words and
 * the least a card is tall: five minutes are drawn taller than they are, and where that makes neighbours
 * meet they stand side by side too. In the order of the day.
 */
export const layOutCards = <T extends Span>(items: readonly T[], scale: TimeScale, least: number): LaidCard<T>[] => {
  const standing = items
    .flatMap(about => {
      const one = standingOf(about, scale, least);
      return one ? [{...one, about, ms: about.end - about.start}] : [];
    })
    .sort((a, b) => a.top - b.top || b.ms - a.ms);
  const laid: LaidCard<T>[] = [];
  let group: Array<Laying<T>> = [];
  for (const one of standing) {
    const met = group.filter(other => lieTogether(one, other));
    if (group.every(other => one.top >= other.top + other.height - TOUCHING)) {
      laid.push(...(group.length > 0 ? spreadOut(group) : []));
      group = [];
    }
    let column = 0;
    while (met.some(other => other.column === column)) {
      column++;
    }
    group.push({...one, column});
  }
  return group.length > 0 ? [...laid, ...spreadOut(group)] : laid;
};

/** The least a finger can be asked to hit. */
const FINGER = 48;

/** The thin card a tap beside it was meant for, or null when the tap was on an empty place. */
export const cardNear = <T>(
  cards: readonly LaidCard<T>[],
  tap: {y: number; /** A share of the line's width. */ x: number},
): LaidCard<T> | null => {
  const missedBy = (card: LaidCard<T>): number =>
    Math.max(card.top - tap.y, tap.y - (card.top + card.height), 0) - Math.max(0, (FINGER - card.height) / 2);
  return cards
    .filter(card => tap.x >= card.left && tap.x <= card.left + card.width && missedBy(card) <= 0)
    .reduce<LaidCard<T> | null>((best, card) => (best && missedBy(best) <= missedBy(card) ? best : card), null);
};

/**
 * Labels in one column, each as near its own place as the others let it be: given in order, `apart` from
 * one another, and none past `end`.
 */
export const spaceOut = (wanted: readonly number[], apart: number, end: number): number[] => {
  const placed: number[] = [];
  for (const top of wanted) {
    placed.push(Math.max(top, (placed[placed.length - 1] ?? -Infinity) + apart));
  }
  let limit = end - apart;
  for (let i = placed.length - 1; i >= 0; i--) {
    placed[i] = Math.min(placed[i] ?? 0, limit);
    limit = (placed[i] ?? 0) - apart;
  }
  return placed;
};

/** Money spent at about the same time, as one mark on the line. */
export interface MoneyMark<T> {
  key: string;
  /** The middle of the mark. */
  top: number;
  rows: readonly T[];
  amount: number;
}

/** What was spent, each at its time; those closer together than `apart` points become one, with their sum. */
export const foldMoney = <T extends {id: string; at: number; amount: number}>(
  rows: readonly T[],
  scale: TimeScale,
  apart: number,
): MoneyMark<T>[] => {
  const marks: Array<{top: number; rows: T[]}> = [];
  const inside = rows.filter(row => row.at >= scale.window.start && row.at < scale.window.end);
  for (const row of inside.sort((a, b) => a.at - b.at)) {
    // A mark is not cut by the ends of the day.
    const top = Math.min(Math.max(topOf(row.at, scale), apart / 2), heightOf(scale) - apart / 2);
    const last = marks[marks.length - 1];
    if (last && top - last.top < apart) {
      last.rows.push(row);
    } else {
      marks.push({top, rows: [row]});
    }
  }
  return marks.map(mark => ({
    key: mark.rows.map(row => row.id).join(' '),
    top: mark.top,
    rows: mark.rows,
    amount: sumAmounts(mark.rows),
  }));
};

/** The moment to have in view when a day is opened with nothing on it: eight in the morning. */
const MORNING = 8 * 60;
/** How much is shown before it. */
const LEAD = HOUR_MS;

/**
 * The moment at the top of the page when a day is opened: a little before now on the day it is, else a
 * little before the first thing of the day. A block from the night before (sleep) is not a first thing.
 */
export const openingMoment = (day: IsoDay, now: number, things: readonly Span[], blocks: readonly Span[]): number => {
  const window = daySpan(day);
  const firstOf = (spans: readonly Span[]): number =>
    Math.min(Infinity, ...spans.map(span => span.start).filter(start => start >= window.start && start < window.end));
  const first = Math.min(firstOf(things), firstOf(blocks));
  const about =
    now >= window.start && now < window.end
      ? now - LEAD / 2
      : Number.isFinite(first)
        ? first
        : momentOfMinute(day, MORNING);
  return Math.max(window.start, about - LEAD);
};

/** A stored date ('YYYY-MM-DDTHH:mm:ss', local) as a moment; null when it says no time of day. */
export const momentOfDate = (date: string): number | null => {
  const at = /T\d{2}:\d{2}/.test(date) ? new Date(date).getTime() : NaN;
  return Number.isNaN(at) ? null : at;
};
