/** Cards side by side on the diary's page (Spent). */
import type {DiaryEntry} from '../../../../src/domain/diary';
import {photoName} from '../../../harness/diaryEntry';
import {columnsThatFit, inColumns} from '../../../../src/features/diary/diaryColumns';

const entry = (id: string, body: string, isList = false): DiaryEntry => ({
  id,
  userId: 'me',
  day: '2026-11-05',
  minute: null,
  title: '',
  body,
  isList,
  color: '',
  labels: [],
  photos: [],
  pinned: false,
  archivedAt: null,
  createdAt: 1,
  updatedAt: 1,
});
const ids = (columns: DiaryEntry[][]) => columns.map(column => column.map(({id}) => id));

it('fills the shortest column next, so that a long entry has short ones beside it', () => {
  const long = entry('long', 'x'.repeat(2000));
  const list = entry('list', '[ ] a\n[ ] b\n[ ] c', true);
  expect(ids(inColumns([long, entry('a', 'a'), entry('b', 'b'), list, entry('c', 'c')], 2))).toEqual([
    ['long', 'c'],
    ['a', 'b', 'list'],
  ]);
  expect(ids(inColumns([long, list], 1))).toEqual([['long', 'list']]);
  expect(inColumns([], 2)).toEqual([[], []]);
});

it('has one column where the words need the width, and never too many', () => {
  expect(columnsThatFit(360, 1)).toBe(2);
  expect(columnsThatFit(360, 1.5)).toBe(1);
  expect(columnsThatFit(120, 1)).toBe(1);
  expect(columnsThatFit(600, 0.85)).toBe(3);
  expect(columnsThatFit(2000, 1)).toBe(4);
});

it('counts an entry’s photos as part of its height, a tall one for more than a wide one', () => {
  const pictured = (id: string, width: number, height: number): DiaryEntry => ({
    ...entry(id, 'a'),
    photos: [{name: photoName(1), width, height}],
  });
  const words = entry('words', 'a\nb\nc\nd\ne\nf');
  // Beside six lines of text there is room under a wide photo, and none under a tall one.
  expect(ids(inColumns([pictured('wide', 1600, 900), words, entry('next', 'n')], 2))).toEqual([
    ['wide', 'next'],
    ['words'],
  ]);
  expect(ids(inColumns([pictured('tall', 900, 1600), words, entry('next', 'n')], 2))).toEqual([
    ['tall'],
    ['words', 'next'],
  ]);
});
