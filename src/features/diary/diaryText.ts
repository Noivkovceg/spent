import type {DiaryColor} from '../../domain/diary';
import type {IsoDay} from '../../domain/types';
import {momentOfMinute} from '../../domain/blocks';
import {formatDisplayDate} from '../../platform/dateFormat';

/** What each paper is called. */
export const PAPER_NAMES = {
  '': 'diary.plainPaper',
  red: 'colourNames.red',
  orange: 'colourNames.orange',
  yellow: 'diary.yellow',
  green: 'colourNames.green',
  teal: 'colourNames.teal',
  blue: 'colourNames.blue',
  purple: 'colourNames.purple',
  pink: 'colourNames.pink',
  brown: 'colourNames.brown',
} as const satisfies Record<DiaryColor, string>;

/** The clock's words for a minute of `day`. */
export const clockOf = (day: IsoDay, minute: number): string =>
  formatDisplayDate(new Date(momentOfMinute(day, minute)), 'time');
