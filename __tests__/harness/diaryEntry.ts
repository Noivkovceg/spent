import type {DiaryEntry} from '../../src/domain/diary';

/** An entry of the diary as the services give it, plain but for what a test names. */
export const diaryEntry = (over: Partial<DiaryEntry> = {}): DiaryEntry => ({
  id: 'e1',
  userId: 'u1',
  day: '2026-11-06',
  minute: null,
  title: '',
  body: 'Rain',
  isList: false,
  color: '',
  labels: [],
  photos: [],
  pinned: false,
  archivedAt: null,
  createdAt: 0,
  updatedAt: 0,
  ...over,
});

/** The name of a picture's file, a different one for each figure. */
export const photoName = (figure: number): string => `00000000-0000-4000-8000-${String(figure).padStart(12, '0')}.jpg`;
