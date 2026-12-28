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
/** The strip a time block's name runs down; the cards stand to the right of it. */
export const LANE = 26;
/** The same strip where the plan and the day stand side by side. */
export const LANE_NARROW = 16;
/** Between the strip and the cards, and between the cards and the block's edge. */
export const AIR = 5;
/** The line's end, clear of the screen's edge. */
export const EDGE = 10;

/**
 * A block's colour as its background, as its strip, and where it stands alone in a small picture. The
 * dark page swallows a tint, so it takes more.
 */
export const blockTints = (color: string, isDark: boolean): {wash: string; strip: string; solid: string} => ({
  wash: hexToRgba(color, isDark ? 0.2 : 0.13),
  strip: hexToRgba(color, isDark ? 0.46 : 0.3),
  solid: hexToRgba(color, isDark ? 0.7 : 0.6),
});

/** An hour's name down the side: "09:00", and "9 AM" where the phone says so, for the column is narrow. */
export const hourLabel = (at: Date): string => {
  const time = formatDisplayDate(at, 'time');
  return phoneUses24HourClock() === false ? time.replace(':00', '') : time;
};
/** The same for an hour of no day in particular. */
export const anyHourLabel = (hour: number): string => hourLabel(new Date(2026, 0, 5, hour));
