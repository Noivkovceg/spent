import {DAY_MS} from './time';
import type {IsoDay} from './types';

/**
 * A day as one whole number (days since 1 January 1970) and back, for work over years of days, where
 * moving a day key along one by one would be slow. The clock changing twice a year does not matter here.
 */
export const dayNumberOf = (day: IsoDay): number =>
  Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))) / DAY_MS;

export const dayOfNumber = (dayNumber: number): IsoDay =>
  // toISOString is always 'YYYY-MM-DDT…' in UTC for the years an app's day can have.
  new Date(dayNumber * DAY_MS).toISOString().slice(0, 10) as IsoDay;
