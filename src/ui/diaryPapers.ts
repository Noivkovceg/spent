import type {DiaryColor} from '../domain/diary';

/** The papers a diary entry can be written on, by theme. Ink and the quiet text both read on each of them (its test). */
const PAPERS: Readonly<Record<Exclude<DiaryColor, ''>, {light: string; dark: string}>> = {
  red: {light: '#F9D7D3', dark: '#4A2422'},
  orange: {light: '#FBE0C8', dark: '#4A3018'},
  yellow: {light: '#FAF0BE', dark: '#443B14'},
  green: {light: '#DDEFC9', dark: '#2B3F1C'},
  teal: {light: '#CBEBE3', dark: '#123F38'},
  blue: {light: '#CFE3F7', dark: '#1B3852'},
  purple: {light: '#E2D9F6', dark: '#352B57'},
  pink: {light: '#F7D6E6', dark: '#4A2338'},
  brown: {light: '#EADFD3', dark: '#3B3128'},
};

/** The entry's paper; null for a plain one, which lies on whatever a card does. */
export const paperOf = (color: DiaryColor, isDark: boolean): string | null =>
  color === '' ? null : PAPERS[color][isDark ? 'dark' : 'light'];
