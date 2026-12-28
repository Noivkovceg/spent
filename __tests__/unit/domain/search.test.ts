/** Finding by a word: which letters count, what is added up, what is offered to search for. */
import {findIn, indexRecords, oftenWritten, partIn, type SearchRecord} from '../../../src/domain/search';
import type {IsoDay} from '../../../src/domain/types';

const record = (part: Partial<SearchRecord> & Pick<SearchRecord, 'id'>): SearchRecord => ({
  kind: 'expense',
  title: '',
  note: '',
  categoryId: null,
  day: '2026-11-04',
  order: 0,
  ...part,
});
const find = (records: SearchRecord[], query: string) =>
  findIn(
    indexRecords(records, id => (id === 'road' ? 'Transport' : undefined)),
    query,
  );
const ids = (records: SearchRecord[], query: string) => find(records, query).flatMap(({items}) => items.map(i => i.id));

it('capitals, accents and the dots of ё do not count, in any alphabet', () => {
  const records = [
    record({id: 'a', title: 'ТАКСИ домой'}),
    record({id: 'b', title: 'Ёлка'}),
    record({id: 'c', title: 'Çörek'}),
  ];
  expect(ids(records, 'такси')).toEqual(['a']);
  expect(ids(records, 'елка')).toEqual(['b']);
  expect(ids(records, 'corek')).toEqual(['c']);
});

it('every word must be there: in the title, the note, the category or the amount', () => {
  const records = [
    record({id: 'home', title: 'Taxi', note: 'home from work', categoryId: 'road', amount: 60}),
    record({id: 'out', title: 'Taxi', categoryId: 'road', amount: 45}),
  ];
  expect(ids(records, 'taxi work')).toEqual(['home']);
  expect(ids(records, 'transport 45')).toEqual(['out']);
  expect(ids(records, 'taxi plane')).toEqual([]);
  expect(ids(records, '   ')).toEqual([]);
});

it('each kind apart, newest first, with its money less what came back and its time added up', () => {
  const groups = find(
    [
      record({id: 'old', title: 'taxi', amount: 0.1, day: '2026-10-30'}),
      record({id: 'new', title: 'taxi', amount: 60.2, refunded: 10}),
      record({id: 'ride', kind: 'time', title: 'taxi', ms: 5}),
      record({id: 'walk', kind: 'time', title: 'no taxi', ms: 7}),
      record({id: 'did', kind: 'task', title: 'book a taxi', done: true, day: '2026-11-05'}),
      record({id: 'to do', kind: 'task', title: 'call a taxi', day: ''}),
    ],
    'taxi',
  );
  expect(groups.map(({kind, items, amount, ms}) => [kind, items.map(i => i.id), amount, ms])).toEqual([
    ['expense', ['new', 'old'], 50.3, 0],
    ['time', ['ride', 'walk'], 0, 12],
    ['task', ['to do', 'did'], 0, 0],
  ]);
  const november = {start: '2026-11-01' as IsoDay, next: '2026-12-01' as IsoDay};
  expect(groups[0] && partIn(groups[0], november).amount).toBe(50.2);
});

it('offers what was written more than once lately, the oftenest first', () => {
  const records = [
    ...['1', '2', '3'].map(id => record({id, title: id === '3' ? 'Taxi' : 'taxi '})),
    ...['4', '5'].map(id => record({id, title: 'Bus'})),
    record({id: '6', title: 'Once'}),
    ...['7', '8'].map(id => record({id, title: 'Long ago', day: '2026-01-01'})),
  ];
  expect(oftenWritten(records, '2026-08-01', 5)).toEqual(['taxi', 'Bus']);
  expect(oftenWritten(records, '2026-08-01', 1)).toEqual(['taxi']);
});
