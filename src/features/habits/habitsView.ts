import {createMmkvPreference, oneOf} from '../../platform/mmkvPreference';
import type {HabitItem} from './hooks/useHabits';

/** How the habits are listed: in the user's own order, the strongest first, by name, or only what is still to do. */
export const HABITS_VIEWS = ['mine', 'strong', 'name', 'todo'] as const;
export type HabitsView = (typeof HABITS_VIEWS)[number];

export const habitsViewPreference = createMmkvPreference<HabitsView>('habitsView', oneOf(HABITS_VIEWS), 'mine');

/** The habits (given in the user's own order) as `view` lists them. */
export const arrangeHabits = (habits: readonly HabitItem[], view: HabitsView): HabitItem[] => {
  switch (view) {
    case 'strong':
      return [...habits].sort((a, b) => b.strength - a.strength);
    case 'name':
      return [...habits].sort((a, b) => a.habit.title.localeCompare(b.habit.title));
    case 'todo':
      return habits.filter(({onDay}) => onDay.left);
    default:
      return [...habits];
  }
};

/** A day's column: a 48 target. */
export const DAY_WIDTH = 48;
/** What a habit's name needs beside the days, its ring included. */
const NAME_WIDTH = 150;
const MOST_DAYS = 14;

/** How many days fit beside the names on a screen this wide, inside the page's and the card's edges. */
export const daysThatFit = (screenWidth: number, fontScale: number): number => {
  // The names grow with the text, up to half as wide again; past that they wrap.
  const free = screenWidth - 44 - NAME_WIDTH * Math.min(1.5, Math.max(1, fontScale));
  return Math.min(MOST_DAYS, Math.max(2, Math.floor(free / DAY_WIDTH)));
};
