import type {HabitEntryData} from './habits';

/**
 * What takes a day's tick back. Normally nothing is said of the day any more, but not when it has a note,
 * which would go with it, or when a timer made the tick, which would make it again: then the day is said
 * to be missed.
 */
export const untickOf = (entry: Pick<HabitEntryData, 'source' | 'note'>): 'nothing' | 'missed' =>
  entry.note !== '' || entry.source === 'timer' ? 'missed' : 'nothing';
