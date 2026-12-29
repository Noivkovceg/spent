/** The diary's rules (Spent): lists kept as text, names, labels, and which entries a page shows. */
import {
  arrangeDiary,
  bodyOf,
  entryAsText,
  isBlank,
  itemsOf,
  labelsOf,
  latestFirst,
  listToText,
  MAX_LABEL,
  MAX_LABELS,
  nameOfEntry,
  packLabels,
  packPhotos,
  textToList,
  tidyLabel,
  tidyLabels,
  unpackLabels,
  unpackPhotos,
  wordsOfEntry,
  type DiaryEntry,
  type DiaryFilter,
} from '../../../src/domain/diary';
import {photoName} from '../../harness/diaryEntry';

const entry = (over: Partial<DiaryEntry> & Pick<DiaryEntry, 'id'>): DiaryEntry => ({
  userId: 'me',
  day: '2026-11-05',
  minute: null,
  title: '',
  body: 'Something',
  isList: false,
  color: '',
  labels: [],
  photos: [],
  pinned: false,
  archivedAt: null,
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

describe('a list is text with marks', () => {
  it('reads what it wrote, an empty thing too', () => {
    const items = [
      {text: 'Bread', done: true},
      {text: '', done: false},
      {text: '[x] in the text itself', done: false},
    ];
    expect(bodyOf(items)).toBe('[x] Bread\n[ ] \n[ ] [x] in the text itself');
    expect(itemsOf(bodyOf(items))).toEqual(items);
    expect(itemsOf('')).toEqual([]);
    expect(bodyOf([])).toBe('');
  });

  it('a line with no mark is still to do, and one whose space was lost keeps its mark', () => {
    expect(itemsOf('Bread\n[x]Apples\n[ ]')).toEqual([
      {text: 'Bread', done: false},
      {text: 'Apples', done: true},
      {text: '', done: false},
    ]);
  });

  it('a thing is one line, whatever was pasted into it', () => {
    expect(bodyOf([{text: 'a \n\n b', done: false}])).toBe('[ ] a b');
  });

  it('turns text into a list and back', () => {
    const list = textToList('Bread\n\n  Apples ');
    expect(list).toBe('[ ] Bread\n[ ] Apples');
    expect(listToText(list)).toBe('Bread\nApples');
  });
});

it('is called by its title, or by the first line that says something', () => {
  expect(nameOfEntry({title: ' Rain ', body: 'x', isList: false})).toBe('Rain');
  expect(nameOfEntry({title: ' ', body: '\n  \n First words\nmore', isList: false})).toBe('First words');
  expect(nameOfEntry({title: '', body: '[ ] \n[x] Bread', isList: true})).toBe('Bread');
  expect(wordsOfEntry({body: '[x] Bread', isList: false})).toBe('[x] Bread');
  expect(isBlank({title: '', body: '[ ] \n[x] ', isList: true, photos: []})).toBe(true);
  expect(isBlank({title: '', body: ' \n', isList: false, photos: []})).toBe(true);
  expect(isBlank({title: '', body: '.', isList: false, photos: []})).toBe(false);
  // A photo says something by itself.
  expect(isBlank({title: '', body: '', isList: false, photos: [{name: photoName(1), width: 4, height: 3}]})).toBe(
    false,
  );
});

it('packs its photos and unpacks them; what is no photo is left out, and a damaged column is none', () => {
  const photos = [
    {name: photoName(1), width: 1600, height: 1200},
    {name: photoName(2), width: 900, height: 1600},
  ];
  expect(unpackPhotos(packPhotos(photos))).toEqual(photos);
  expect(packPhotos([])).toBe('');
  expect(unpackPhotos('')).toEqual([]);
  expect(unpackPhotos('[{')).toEqual([]);
  expect(unpackPhotos('{"name":1}')).toEqual([]);
  const odd = [
    {name: '../../shared_prefs/x.jpg', width: 1, height: 1},
    {name: photoName(3), width: 0, height: 1},
    {name: photoName(3), width: 1, height: -1},
    {name: photoName(3), width: 1},
    {width: 1, height: 1},
    {name: 7, width: 1, height: 1},
    null,
    'x',
    ...photos.slice(0, 1),
  ];
  expect(unpackPhotos(JSON.stringify(odd))).toEqual(photos.slice(0, 1));
});

it('is given to another app with its title over it and its marks as boxes', () => {
  expect(entryAsText({title: 'To buy', body: '[x] Bread\n[ ] Apples', isList: true})).toBe(
    'To buy\n\n☑ Bread\n☐ Apples',
  );
  expect(entryAsText({title: '', body: 'Only this', isList: false})).toBe('Only this');
});

describe('labels', () => {
  it('are one line, not too long, and none twice however it is written', () => {
    expect(tidyLabel('  My \n ideas ')).toBe('My ideas');
    expect(tidyLabel('x'.repeat(100))).toHaveLength(MAX_LABEL);
    expect(tidyLabels(['Ideas', ' ideas', 'Идеи', '', 'IDEAS', 'идеи'])).toEqual(['Ideas', 'Идеи']);
    expect(tidyLabels(Array.from({length: 50}, (_, i) => `l${i}`))).toHaveLength(MAX_LABELS);
  });

  it('come back as they were kept, and a damaged cell has none', () => {
    expect(unpackLabels(packLabels(['a, b', '"c"']))).toEqual(['a, b', '"c"']);
    expect(packLabels([])).toBe('');
    expect(unpackLabels('')).toEqual([]);
    expect(unpackLabels('{oops')).toEqual([]);
    expect(unpackLabels('{"a":1}')).toEqual([]);
    expect(unpackLabels('["a", 3]')).toEqual(['a']);
  });

  it('are listed by name, each once', () => {
    expect(labelsOf([{labels: ['Work', 'ideas']}, {labels: ['Ideas', 'Work']}, {labels: []}])).toEqual([
      'ideas',
      'Work',
    ]);
  });
});

describe('the page', () => {
  const ALL: DiaryFilter = {archived: false, query: '', label: null, color: null};
  const entries = [
    entry({id: 'noon', minute: 720}),
    entry({id: 'morning', minute: 480}),
    entry({id: 'anytime'}),
    entry({id: 'anytime later', createdAt: 2}),
    entry({id: 'october', day: '2026-10-31', labels: ['Ideas'], color: 'blue'}),
    entry({id: 'pinned', day: '2025-01-01', pinned: true, title: 'Café plans'}),
    entry({id: 'away', day: '2026-11-06', archivedAt: 5, title: 'An old café', labels: ['ideas']}),
  ];
  const ids = (filter: Partial<DiaryFilter>) => {
    const page = arrangeDiary(entries, {...ALL, ...filter});
    return [page.pinned, ...page.months.map(month => month.entries)].map(group => group.map(({id}) => id));
  };

  it('has the pinned first, then month by month, the latest first', () => {
    expect(ids({})).toEqual([['pinned'], ['noon', 'morning', 'anytime later', 'anytime'], ['october']]);
    const page = arrangeDiary(entries, ALL);
    expect(page.months.map(({month}) => month)).toEqual(['2026-11', '2026-10']);
    expect(page.count).toBe(6);
    expect([...entries].sort(latestFirst)[0]?.id).toBe('away');
  });

  it('shows what was put away on its own page, and to someone looking for words', () => {
    expect(ids({archived: true})).toEqual([[], ['away']]);
    expect(ids({query: 'CAFE'})).toEqual([['pinned'], ['away']]);
    expect(ids({query: 'cafe old'})).toEqual([[], ['away']]);
    expect(ids({query: 'cafe plans', archived: true})).toEqual([[]]);
  });

  it('goes by label and by colour, and words find a label', () => {
    expect(ids({label: 'IDEAS'})).toEqual([[], ['october']]);
    expect(ids({color: 'blue'})).toEqual([[], ['october']]);
    expect(ids({color: 'red'})).toEqual([[]]);
    expect(ids({query: 'ideas'})).toEqual([[], ['away'], ['october']]);
  });

  it('looks through the words of a list, not its marks', () => {
    const list = [entry({id: 'list', isList: true, body: '[x] Bread'})];
    expect(arrangeDiary(list, {...ALL, query: 'bread'}).count).toBe(1);
    expect(arrangeDiary(list, {...ALL, query: '[x]'}).count).toBe(0);
  });
});
