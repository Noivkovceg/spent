import {shiftIsoDay} from './dates';
import type {Span} from './time';
import type {IsoDay} from './types';
import {fallsOn, type WeekdayBits} from './weekdays';

const MINUTES_A_DAY = 1440;

/**
 * Time blocks (schema v8): the big stretches a day is made of (Work, Commute, Sleep). A block is the
 * background tasks sit on, so its time is never added to theirs, and only one holds at a time.
 */

/** One line of the weekly schedule. */
export interface BlockRuleData {
  id: string;
  userId: string;
  title: string;
  categoryId: string | null;
  color: string;
  days: WeekdayBits;
  /** Minutes after local midnight. An end at or before the start is on the next day. */
  startMinute: number;
  endMinute: number;
  fromDay: IsoDay;
  /** The last day it applies, or null while it goes on. */
  untilDay: IsoDay | null;
}

/** What a block really was on one day: a correction of the schedule (`ruleId`), or one outside it. */
export interface BlockData {
  id: string;
  userId: string;
  ruleId: string | null;
  title: string;
  categoryId: string | null;
  color: string;
  day: IsoDay;
  /** Epoch milliseconds. */
  startAt: number;
  endAt: number;
  skipped: boolean;
}

/** A block where it stands on the calendar. One cut in two by another (lunch inside work) gives two of these. */
export interface PlacedBlock {
  /** Unlike any other on the page: the rule or block it comes from, its day, and which piece. */
  key: string;
  ruleId: string | null;
  /** The stored day's row, when there is one; null for a block straight from the schedule. */
  blockId: string | null;
  title: string;
  categoryId: string | null;
  color: string;
  day: IsoDay;
  /** This piece. */
  start: number;
  end: number;
  /** The whole block, as planned or as corrected. */
  wholeStart: number;
  wholeEnd: number;
}

/** A minute of a local day as a moment; past 1440 it is on the next day. */
export const momentOfMinute = (day: IsoDay, minute: number): number => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(year, month - 1, date, 0, minute).getTime();
};

/** When a rule's block starts and ends if it starts on `day`. */
export const ruleSpanOn = (rule: Pick<BlockRuleData, 'startMinute' | 'endMinute'>, day: IsoDay): Span => ({
  start: momentOfMinute(day, rule.startMinute),
  end: momentOfMinute(day, rule.endMinute + (rule.endMinute <= rule.startMinute ? MINUTES_A_DAY : 0)),
});

const ruleHoldsOn = (rule: BlockRuleData, day: IsoDay): boolean =>
  fallsOn(rule.days, day) && day >= rule.fromDay && (rule.untilDay === null || day <= rule.untilDay);

/** What is left of `span` once the spans already taken are cut out of it. */
export const leftOf = (span: Span, taken: readonly Span[]): Span[] =>
  taken.reduce<Span[]>(
    (pieces, cut) =>
      pieces.flatMap(piece =>
        cut.end <= piece.start || cut.start >= piece.end
          ? [piece]
          : [
              {start: piece.start, end: cut.start},
              {start: cut.end, end: piece.end},
            ].filter(rest => rest.end > rest.start),
      ),
    [span],
  );

/**
 * The blocks that hold on `days` (in order, one after another), earliest first and never two at a
 * time. What the user said about one day beats the schedule; between two of a kind the one that
 * starts later is on top, so lunch cuts work in two rather than disappearing under it. A lunch
 * planned inside work still cuts it when only work was corrected: "work ended at five" says nothing
 * about lunch.
 */
export const placeBlocks = (
  rules: readonly BlockRuleData[],
  blocks: readonly BlockData[],
  days: readonly IsoDay[],
): PlacedBlock[] => {
  const [first] = days;
  const last = days[days.length - 1];
  if (first === undefined || last === undefined) {
    return [];
  }
  const window = {start: momentOfMinute(first, 0), end: momentOfMinute(last, MINUTES_A_DAY)};
  const said = new Set(blocks.flatMap(block => (block.ruleId === null ? [] : [`${block.ruleId} ${block.day}`])));
  // The night before reaches into the first day.
  const scheduled = [shiftIsoDay(first, -1), ...days].flatMap(day =>
    rules
      .filter(rule => ruleHoldsOn(rule, day) && !said.has(`${rule.id} ${day}`))
      .map(rule => ({...ruleSpanOn(rule, day), about: rule, ruleId: rule.id, blockId: null, day, spoken: false})),
  );
  const spoken = blocks
    .filter(block => !block.skipped)
    .map(block => ({
      start: block.startAt,
      end: block.endAt,
      about: block,
      ruleId: block.ruleId,
      blockId: block.id,
      day: block.day,
      spoken: true,
    }));
  /** The scheduled blocks that were to cut a corrected one in two all along. */
  const holesIn = (one: (typeof spoken)[number] | (typeof scheduled)[number]): Span[] => {
    const rule = one.spoken ? rules.find(own => own.id === one.ruleId) : undefined;
    if (!rule) {
      return [];
    }
    const planned = ruleSpanOn(rule, one.day);
    return scheduled.filter(other => other.start > planned.start && other.end <= planned.end);
  };
  const taken: Span[] = [];
  const placed: PlacedBlock[] = [];
  const byRank = [...scheduled, ...spoken]
    .filter(one => one.end > window.start && one.start < window.end)
    .sort((a, b) => Number(b.spoken) - Number(a.spoken) || b.start - a.start || a.end - b.end);
  for (const one of byRank) {
    const own = leftOf(one, holesIn(one));
    const pieces = own.flatMap(piece => leftOf(piece, taken));
    pieces.forEach((piece, i) => {
      placed.push({
        key: `${one.blockId ?? one.ruleId ?? ''} ${one.day} ${i}`,
        ruleId: one.ruleId,
        blockId: one.blockId,
        title: one.about.title,
        categoryId: one.about.categoryId,
        color: one.about.color,
        day: one.day,
        start: piece.start,
        end: piece.end,
        wholeStart: one.start,
        wholeEnd: one.end,
      });
    });
    taken.push(...own);
  }
  return placed.sort((a, b) => a.start - b.start);
};

/** The block that holds at a moment, or null between blocks. */
export const blockAt = <T extends Span>(placed: readonly T[], moment: number): T | null =>
  placed.find(block => block.start <= moment && moment < block.end) ?? null;
