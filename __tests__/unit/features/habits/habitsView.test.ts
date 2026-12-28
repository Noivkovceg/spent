/** How the habits are listed, and how many days stand beside them. */
import {arrangeHabits, daysThatFit} from '../../../../src/features/habits/habitsView';
import type {HabitItem} from '../../../../src/features/habits/hooks/useHabits';

const item = (title: string, strength: number, left: boolean) =>
  // Only what the lists go by; the rest of a habit does not matter here.
  ({habit: {id: title, title}, strength, onDay: {left}}) as unknown as HabitItem;
const HABITS = [item('Walk', 0.2, true), item('read', 0.9, false), item('Ärger', 0.5, true)];
const titles = (view: Parameters<typeof arrangeHabits>[1]) => arrangeHabits(HABITS, view).map(({habit}) => habit.title);

it('lists them in the user’s order, by strength, by name, or only those still to do', () => {
  expect(titles('mine')).toEqual(['Walk', 'read', 'Ärger']);
  expect(titles('strong')).toEqual(['read', 'Ärger', 'Walk']);
  expect(titles('name')).toEqual(['Ärger', 'read', 'Walk']);
  expect(titles('todo')).toEqual(['Walk', 'Ärger']);
});

it('shows as many days as fit, fewer beside large words, never less than two nor more than two weeks', () => {
  expect(daysThatFit(360, 1)).toBe(3);
  expect(daysThatFit(390, 1)).toBe(4);
  expect(daysThatFit(430, 1)).toBe(4);
  expect(daysThatFit(390, 2)).toBe(2);
  expect(daysThatFit(320, 1)).toBe(2);
  expect(daysThatFit(800, 1)).toBe(12);
  expect(daysThatFit(1400, 1)).toBe(14);
});
