import type {HabitFields} from '../../data/services/habitService';
import type {Bound, HabitData, HabitKind, TimerLink} from '../../domain/habits';
import {EVERY_DAY, NO_DAYS, type WeekdayBits} from '../../domain/weekdays';
import {readFigure, writeFigure} from './habitInput';

/** How often, as the form asks it. A number is asked for over a day, a week, a month or some days. */
export const YES_NO_RHYTHMS = ['daily', 'week', 'every', 'times'] as const;
export const NUMBER_RHYTHMS = ['daily', 'week', 'month', 'every'] as const;
export type Rhythm = (typeof YES_NO_RHYTHMS)[number] | (typeof NUMBER_RHYTHMS)[number];

const WEEK = 7;
const MONTH = 30;
/** Timed this long, a habit is ticked, until the form is told otherwise. */
const TIMER_MINUTES = 10;
/** The longest stretch a habit can be spread over. */
export const MOST_DAYS = 60;

/** Everything the form holds; figures as typed. */
export interface HabitDraft {
  title: string;
  question: string;
  note: string;
  kind: HabitKind;
  unit: string;
  target: string;
  targetKind: Bound;
  rhythm: Rhythm;
  /** For 'week' and 'times'. */
  times: number;
  /** For 'every' and 'times'. */
  days: number;
  icon: string;
  color: string;
  /** Null: no reminder. */
  reminderMinute: number | null;
  reminderDays: WeekdayBits;
  timerBy: TimerLink;
  timerTitle: string;
  /** Minutes, as typed; `takesMinutes` may stay empty. */
  timerMinutes: string;
  takesMinutes: string;
}

const rhythmOf = ({kind, times, perDays}: Pick<HabitData, 'kind' | 'times' | 'perDays'>): Rhythm => {
  if (kind === 'number') {
    return perDays === 1 ? 'daily' : perDays === WEEK ? 'week' : perDays === MONTH ? 'month' : 'every';
  }
  if (times >= perDays) {
    return 'daily';
  }
  return perDays === WEEK ? 'week' : times === 1 ? 'every' : 'times';
};

/** What the form opens with: the habit's own, or a yes or no for every day. */
export const draftOf = (habit: HabitData | null, color: string): HabitDraft =>
  habit
    ? {
        title: habit.title,
        question: habit.question,
        note: habit.note,
        kind: habit.kind,
        unit: habit.unit,
        target: writeFigure(habit.target),
        targetKind: habit.targetKind,
        rhythm: rhythmOf(habit),
        times: habit.times < habit.perDays ? habit.times : 3,
        days: habit.perDays > 1 ? habit.perDays : 2,
        icon: habit.icon ?? 'target',
        color: habit.color,
        reminderMinute: habit.reminderMinute,
        reminderDays: habit.reminderDays === NO_DAYS ? EVERY_DAY : habit.reminderDays,
        timerBy: habit.timerBy,
        timerTitle: habit.timerTitle,
        timerMinutes: writeFigure(habit.timerMinutes || TIMER_MINUTES),
        takesMinutes: habit.takesMinutes > 0 ? writeFigure(habit.takesMinutes) : '',
      }
    : {
        title: '',
        question: '',
        note: '',
        kind: 'yesNo',
        unit: '',
        target: '',
        targetKind: 'atLeast',
        rhythm: 'daily',
        times: 3,
        days: 2,
        icon: 'target',
        color,
        reminderMinute: null,
        reminderDays: EVERY_DAY,
        timerBy: 'none',
        timerTitle: '',
        timerMinutes: writeFigure(TIMER_MINUTES),
        takesMinutes: '',
      };

/** `times` in every `perDays` days, as the draft says it. */
export const frequencyOf = (
  draft: Pick<HabitDraft, 'kind' | 'rhythm' | 'times' | 'days'>,
): Pick<HabitData, 'times' | 'perDays'> => {
  const {kind, rhythm, times, days} = draft;
  switch (rhythm) {
    case 'week':
      return kind === 'number' ? {times: 1, perDays: WEEK} : {times: Math.min(times, WEEK), perDays: WEEK};
    case 'month':
      return {times: 1, perDays: MONTH};
    case 'every':
      return {times: 1, perDays: days};
    case 'times':
      return {times: Math.min(times, days), perDays: days};
    default:
      return {times: 1, perDays: 1};
  }
};

/** The kind changed: a rhythm the other kind does not have falls back to every day. */
export const withKind = (draft: HabitDraft, kind: HabitKind): HabitDraft => {
  const known: readonly Rhythm[] = kind === 'number' ? NUMBER_RHYTHMS : YES_NO_RHYTHMS;
  return {...draft, kind, rhythm: known.includes(draft.rhythm) ? draft.rhythm : 'daily'};
};

/** What choosing a rhythm sets: its figures start where they mean something, not as "every day" said oddly. */
export const withRhythm = (
  {times, days}: Pick<HabitDraft, 'times' | 'days'>,
  rhythm: Rhythm,
): Pick<HabitDraft, 'rhythm' | 'times' | 'days'> => {
  if (rhythm === 'week') {
    return {rhythm, times: Math.min(times, WEEK - 1), days};
  }
  return {rhythm, times, days: rhythm === 'times' && days <= times ? Math.max(2 * WEEK, times + 1) : days};
};

const DAY_MINUTES = 1440;
/** Typed minutes as a whole number within a day; 0 for none. */
const minutesOf = (text: string): number => Math.min(DAY_MINUTES, Math.round(readFigure(text) ?? 0));

export type DraftProblem = 'noTitle' | 'noTarget' | 'noCategory' | 'noMinutes' | 'noWeekday';

/** What still keeps the draft from being saved, or null. */
export const draftProblem = (draft: HabitDraft, categoryId: string | null): DraftProblem | null => {
  if (draft.title.trim() === '') {
    return 'noTitle';
  }
  const target = readFigure(draft.target);
  // "At most 0" is a real limit (no cigarettes); "at least 0" asks for nothing.
  if (draft.kind === 'number' && (target === null || (target === 0 && draft.targetKind === 'atLeast'))) {
    return 'noTarget';
  }
  if (draft.timerBy === 'category' && categoryId === null) {
    return 'noCategory';
  }
  if (draft.timerBy !== 'none' && draft.kind === 'yesNo' && minutesOf(draft.timerMinutes) === 0) {
    return 'noMinutes';
  }
  return draft.reminderMinute !== null && draft.reminderDays === NO_DAYS ? 'noWeekday' : null;
};

/** The draft as it is saved. */
export const fieldsOf = (draft: HabitDraft, categoryId: string | null): HabitFields => {
  const isNumber = draft.kind === 'number';
  return {
    title: draft.title.trim(),
    question: draft.question.trim(),
    note: draft.note.trim(),
    kind: draft.kind,
    unit: isNumber ? draft.unit.trim() : '',
    target: isNumber ? (readFigure(draft.target) ?? 1) : 1,
    targetKind: isNumber ? draft.targetKind : 'atLeast',
    ...frequencyOf(draft),
    categoryId,
    icon: draft.icon,
    color: draft.color,
    reminderMinute: draft.reminderMinute,
    reminderDays: draft.reminderDays,
    timerBy: draft.timerBy,
    timerTitle: draft.timerBy === 'title' ? draft.timerTitle.trim() : '',
    timerMinutes: minutesOf(draft.timerMinutes) || TIMER_MINUTES,
    takesMinutes: minutesOf(draft.takesMinutes),
  };
};
