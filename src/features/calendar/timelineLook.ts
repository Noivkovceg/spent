import {HOUR_MS} from '../../domain/time';
import {formatDisplayDate, phoneUses24HourClock} from '../../platform/dateFormat';
import {hexToRgba} from '../../ui/colorUtils';
import {TYPE} from '../../ui/typeScale';

/** The measures of the day's time line, in points at the ordinary text size. */

/** How tall an hour is: a quarter of an hour is one line of words, half an hour a name and its times. */
const HOUR = 80;
/** Larger words need a taller hour; past this the line would be all scrolling. */
const MOST_SCALE = 1.6;

/** How far the words, and with them the hours, grow with the phone's text size. */
export const timelineScale = (fontScale: number): number => Math.min(Math.max(fontScale, 1), MOST_SCALE);
export const hourHeight = (fontScale: number): number => HOUR * timelineScale(fontScale);
/** The least a card is tall: a line of words and a hair of air. */
export const leastHeight = (fontScale: number): number => (TYPE.meta.lineHeight + 1) * timelineScale(fontScale);

/** Where the hours are written, and where the line begins. */
export const GUTTER = 46;
/** The strip of the usual week, beside the hours: a time block's colour with its name down it. */
export const LANE = 20;
/** The same strip where the plan and the day stand side by side. */
export const LANE_NARROW = 16;
/** Between the strip and the cards, and between the cards and what stands beside them. */
export const AIR = 5;
/** The column for money and the apps in use, at the line's end; narrower while only money is in it. */
export const SIDE_APPS = 92;
export const SIDE_MONEY = 70;
/** The line's end, clear of the screen's edge. */
export const EDGE = 10;

/**
 * A block's colour as its strip, and where it stands alone in a small picture. The dark page swallows a
 * tint, so it takes more.
 */
export const blockTints = (color: string, isDark: boolean): {strip: string; solid: string} => ({
  strip: hexToRgba(color, isDark ? 0.42 : 0.26),
  solid: hexToRgba(color, isDark ? 0.7 : 0.6),
});
/** What was done, in its category's colour: a tint its words can be read on. */
export const cardTint = (color: string, isDark: boolean): string => hexToRgba(color, isDark ? 0.24 : 0.16);
/** The same in a week's small picture, where there are no words on it. */
export const smallTint = (color: string, isDark: boolean): string => hexToRgba(color, isDark ? 0.62 : 0.55);

/** How far a day's hours can be pinched, in percent: the whole day at one look, and five minutes as a line of words. */
export const DAY_ZOOM = {least: 45, most: 400};
/** A week's begin as low as they are read at all. */
export const WEEK_ZOOM = {least: 100, most: 400};
/** Hours this tall have room for the half hours between them, and these for the quarters. */
const HALVES_FROM = 150;
const QUARTERS_FROM = 240;
/** How far apart the lines across the day are, in ms. */
export const markStep = (hour: number): number => HOUR_MS / (hour >= QUARTERS_FROM ? 4 : hour >= HALVES_FROM ? 2 : 1);

/** An hour's name down the side: "09:00", and "9 AM" where the phone says so, for the column is narrow. */
export const hourLabel = (at: Date): string => {
  if (at.getMinutes() !== 0) {
    return `:${at.getMinutes()}`;
  }
  const time = formatDisplayDate(at, 'time');
  return phoneUses24HourClock() === false ? time.replace(':00', '') : time;
};
/** The same for an hour of no day in particular. */
export const anyHourLabel = (hour: number): string => hourLabel(new Date(2026, 0, 5, hour));

/** A letter's width in our face, as a share of its size: a little over the average, so that a name never just misses. */
const LETTER = 0.6;

/**
 * How a name is written on a card with so much room beside each other: in the usual size, in the small one,
 * or down the card. A word is never broken in the middle.
 */
export const nameFit = (title: string, room: number, scale: number): 'meta' | 'micro' | 'down' => {
  const longest = Math.max(1, ...title.split(/\s+/).map(word => word.length)) * LETTER * scale;
  return longest * TYPE.meta.fontSize <= room ? 'meta' : longest * TYPE.micro.fontSize <= room ? 'micro' : 'down';
};
