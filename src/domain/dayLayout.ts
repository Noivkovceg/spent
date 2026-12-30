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

/** Every full hour from the start of the window, its end left out. */
export const hourMarks = (window: Span): number[] =>
  Array.from({length: Math.ceil((window.end - window.start) / HOUR_MS)}, (_, i) => window.start + i * HOUR_MS);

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

/** A card on the line: something done, or something planned. */
export interface LaidCard<T> extends Standing {
  about: T;
  /** 0 lies on the blocks, 1 on a card, and so on. */
  level: number;
  /** Where its left edge is, as a share of the line's width; every card reaches to the right. */
  left: number;
  /** The part of it no other card covers, for its words: from its own top, and up to a share of the line's width. */
  words: {top: number; height: number; right: number};
}

/** How much further right a card lies than the one under it, as a share of that one's width. */
const INSET = 0.3;
/** Cards that cover each other from end to end have only the width: each gets its part of this much of it. */
const SHARED = 0.96;
/** The furthest right a card may start, however many lie under it. */
const FURTHEST = 0.8;
/** Two cards that meet are not on top of each other. */
const TOUCHING = 1;

interface Laying<T> extends LaidCard<T> {
  start: number;
  end: number;
  bottom: number;
  under: Laying<T> | null;
}

const lieTogether = (a: {top: number; bottom: number}, b: {top: number; bottom: number}): boolean =>
  a.top < b.bottom - TOUCHING && b.top < a.bottom - TOUCHING;

/** What is left of a card's height between the ones that lie on it, from its own top. */
const uncovered = <T>(card: Laying<T>, covers: readonly Laying<T>[]): Array<{top: number; height: number}> => {
  const free: Array<{top: number; height: number}> = [];
  let from = card.top;
  for (const cover of [...covers].sort((a, b) => a.top - b.top)) {
    if (cover.top > from) {
      free.push({top: from - card.top, height: cover.top - from});
    }
    from = Math.max(from, cover.bottom);
  }
  if (from < card.bottom) {
    free.push({top: from - card.top, height: card.bottom - from});
  }
  return free;
};

/**
 * Lays the cards of a day out. The longest lies lowest and as wide as the line; a shorter one at the
 * same time lies on it, further right, so that both can be read and tapped. `least` is the height of
 * one line of words and the least a card is tall: five minutes are drawn taller than they are, and
 * where that makes neighbours meet they stand side by side. Lowest first, then by time: the order to
 * draw them in.
 */
export const layOutCards = <T extends Span>(items: readonly T[], scale: TimeScale, least: number): LaidCard<T>[] => {
  const placed: Laying<T>[] = [];
  const standing = items.flatMap(about => {
    const one = standingOf(about, scale, least);
    return one ? [{...one, bottom: one.top + one.height, about, start: about.start, end: about.end}] : [];
  });
  // A sort keeps the order of equals: of two alike, the one given last lies on top.
  for (const one of standing.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start)) {
    const met = placed.filter(other => lieTogether(one, other));
    // On top of whatever really happened at the same time; beside one it only meets because both are drawn tall.
    let level = Math.max(0, ...met.filter(other => overlapMs(one, other) >= MINUTE_MS).map(other => other.level + 1));
    while (met.some(other => other.level === level)) {
      level++;
    }
    const under = met.reduce<Laying<T> | null>(
      (best, other) => (other.level < level && (best === null || other.level > best.level) ? other : best),
      null,
    );
    placed.push({...one, level, under, left: 0, words: {top: 0, height: one.height, right: 1}});
  }

  placed.sort((a, b) => a.level - b.level || a.top - b.top);
  const coversOf = new Map(
    placed.map(card => [card, placed.filter(other => other.level > card.level && lieTogether(card, other))]),
  );
  const freeOf = new Map(
    placed.map(card => [card, uncovered(card, coversOf.get(card) ?? []).filter(free => free.height >= least)]),
  );
  // Several timers begun together leave each other nothing but the width: how many share it, from each card up.
  const covered = (card: Laying<T>): boolean => !freeOf.get(card)?.length;
  const sharing = new Map<Laying<T>, number>();
  for (const card of [...placed].reverse()) {
    const above = covered(card) ? placed.filter(other => other.under === card) : [];
    sharing.set(card, 1 + Math.max(0, ...above.map(other => sharing.get(other) ?? 1)));
  }
  // By level, so the one under a card already has its own place, and its part of the width if it shares one.
  const parts = new Map<Laying<T>, number>();
  for (const card of placed) {
    const {under} = card;
    const shared = under && covered(under) ? parts.get(under) : undefined;
    if (under) {
      card.left = Math.min(under.left + (shared ?? INSET * (1 - under.left)), FURTHEST);
    }
    parts.set(card, shared ?? (SHARED * (1 - card.left)) / (sharing.get(card) ?? 1));
  }
  for (const card of placed) {
    const free = freeOf.get(card) ?? [];
    // Two lines, a name and its times, are worth going further down for.
    const [room = free[0]] = free.filter(stretch => stretch.height >= 2 * least);
    card.words = room
      ? {...room, right: 1}
      : {
          top: 0,
          height: card.height,
          right: Math.min(1, ...(coversOf.get(card) ?? []).map(cover => cover.left).filter(left => left > card.left)),
        };
  }
  return placed.map(({about, top, height, fromBefore, goesOn, level, left, words}) => ({
    about,
    top,
    height,
    fromBefore,
    goesOn,
    level,
    left,
    words,
  }));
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
    .filter(card => tap.x >= card.left && missedBy(card) <= 0)
    .reduce<LaidCard<T> | null>((best, card) => (best && missedBy(best) <= missedBy(card) ? best : card), null);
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
