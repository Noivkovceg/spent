import {formatDate, shiftIsoDay} from './dates';
import type {IsoDay} from './types';

/**
 * When Today says that the records live only on this phone (Spent). Pure; the card is
 * features/time/components/BackupReminder.
 */

/** Payments, timed entries and habit marks together: with fewer there is little to lose yet. */
export const RECORDS_WORTH_KEEPING = 30;
/** Quiet for so long after a "Not now", and for as long after a backup file was made. */
const QUIET_DAYS = 30;
/** After the third "Not now" it is never said again. */
const TIMES_SAID = 3;

export interface BackupStanding {
  /** Automatic backup. */
  on: boolean;
  /** When the last backup file was made, by itself or by hand (ms since 1970); 0 for never. */
  lastFileAt: number;
  notNowTimes: number;
  /** The day of the last "Not now". */
  notNowOn: string | null;
}

/** A day ahead of today is a clock that was wrong, and would keep it quiet for years. */
const isRecent = (day: string, today: IsoDay): boolean => day <= today && day > shiftIsoDay(today, -QUIET_DAYS);

/** Whether to say it, if there are records enough: they are counted only when this says yes. */
export const isBackupReminderDue = ({on, lastFileAt, notNowTimes, notNowOn}: BackupStanding, today: IsoDay): boolean =>
  !on &&
  notNowTimes < TIMES_SAID &&
  !(lastFileAt > 0 && isRecent(formatDate(lastFileAt), today)) &&
  !(notNowOn !== null && isRecent(notNowOn, today));
