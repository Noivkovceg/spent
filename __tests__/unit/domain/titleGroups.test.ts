/** When several titles are one thing: what a goal covers, and what the review speaks of together. */
import {distinctTitles, groupTitles, titleCovers, wordsKey} from '../../../src/domain/titleGroups';

describe('what a title covers', () => {
  it.each([
    ['Taxi', 'Taxi to the market', 'a taxi somewhere'],
    ['Taxi', 'taxi ', 'however it is written'],
    ['taxi', 'TAXI, to the office', 'other capitals and signs'],
    ['Taxi to', 'Taxi to the market', 'several words of its own'],
    ['Такси', 'такси домой', 'in Cyrillic, with its capitals'],
    ['Çaý', 'çaý we nan', 'in Turkmen'],
    ['🚕', '🚕', 'no word at all, only the same'],
  ])('%s covers %s: %s', (subject, title) => {
    expect(titleCovers(subject, title)).toBe(true);
  });

  it.each([
    ['Taxi', 'Taxidermy', 'only the letters'],
    ['Taxi', 'Taxis', 'another word'],
    ['Taxi', 'Call a taxi', 'not where it begins'],
    ['Taxi to the market', 'Taxi', 'the longer does not cover the shorter'],
    ['Taxi to the market', 'Taxi to the office', 'another place'],
    ['', 'Taxi', 'no title is no subject'],
    ['Taxi', '', 'nothing to cover'],
    ['!', '?', 'signs are not words'],
  ])('%s does not cover %s: %s', (subject, title) => {
    expect(titleCovers(subject, title)).toBe(false);
  });
});

describe('titles that go together', () => {
  /** `titles` with how often each was paid for, all in one category unless said otherwise. */
  const groups = (titles: Record<string, number>, categoryOf: (title: string) => string | null = () => 'ride') => {
    const of = groupTitles(
      Object.entries(titles).flatMap(([title, times]) =>
        Array.from({length: times}, () => ({title, categoryId: categoryOf(title)})),
      ),
    );
    return Object.keys(titles).map(title => of(title).name);
  };
  const byTitle = (title: string) => title;

  it('two taxis are the taxi, also when they were put in different categories', () => {
    expect(groups({'Taxi to the market': 5, 'Taxi to the office': 4})).toEqual(['Taxi', 'Taxi']);
    expect(groups({'Taxi to the market': 5, 'Taxi to the office': 4}, byTitle)).toEqual(['Taxi', 'Taxi']);
    expect(groups({'Taxi home': 5, 'Taxi airport': 4})).toEqual(['Taxi', 'Taxi']);
    expect(groups({'Такси до дома': 3, 'такси на работу': 3}, byTitle)).toEqual(['Такси', 'такси']);
  });

  it('nothing is put together that only happens to begin alike', () => {
    // In different things, with no word that joins them to what follows.
    expect(groups({'Apple juice': 3, 'Apple cable': 3}, byTitle)).toEqual(['Apple juice', 'Apple cable']);
    expect(groups({'New shoes': 3, 'New phone': 3})).toEqual(['New shoes', 'New phone']);
    expect(groups({'The cinema': 3, 'The market': 3})).toEqual(['The cinema', 'The market']);
    expect(groups({'2 coffees': 3, '2 tickets': 3, '10kg rice': 2, '10kg flour': 2})).toEqual([
      '2 coffees',
      '2 tickets',
      '10kg rice',
      '10kg flour',
    ]);
    expect(groups({'To home': 3, 'To work': 3})).toEqual(['To home', 'To work']);
    expect(groups({'Оплата интернета': 3, 'Оплата света': 3})).toEqual(['Оплата интернета', 'Оплата света']);
    expect(groups({Taxi: 3, Taxidermy: 3})).toEqual(['Taxi', 'Taxidermy']);
  });

  it('one that is nearly all of it speaks for itself, and two payments are too few', () => {
    expect(groups({'Taxi to the market': 10, 'Taxi to the office': 2})).toEqual([
      'Taxi to the market',
      'Taxi to the office',
    ]);
    expect(groups({'Taxi to the market': 1, 'Taxi to the office': 1})).toEqual([
      'Taxi to the market',
      'Taxi to the office',
    ]);
    expect(groups({'Taxi to the market': 3, 'Taxi to the office': 1})).toEqual(['Taxi', 'Taxi']);
    expect(groups({'Taxi to the market': 10})).toEqual(['Taxi to the market']);
  });

  it('a title that was used covers the longer ones, as a goal about it would', () => {
    expect(groups({'Taxi to the market': 10, Taxi: 1})).toEqual(['Taxi', 'Taxi']);
    expect(groups({'Bus pass': 1, 'Bus pass for May': 1, Bread: 1}, byTitle)).toEqual([
      'Bus pass',
      'Bus pass',
      'Bread',
    ]);
    // But not one that is only a filler.
    expect(groups({New: 3, 'New shoes': 3})).toEqual(['New', 'New shoes']);
  });

  it('knows a title it was not made from, and one without a word', () => {
    const of = groupTitles([
      {title: 'Taxi to the market', categoryId: 'ride'},
      {title: 'Taxi to the market', categoryId: 'ride'},
      {title: 'taxi to the office', categoryId: 'ride'},
      {title: ' ', categoryId: null},
    ]);
    expect(of('TAXI to the sea')).toEqual({key: 'taxi', name: 'TAXI'});
    expect(of(' (Taxi) to home')).toEqual({key: 'taxi', name: 'Taxi'});
    expect(of('🚕!')).toEqual({key: '🚕', name: '🚕!'});
    expect(of('')).toEqual({key: '', name: ''});
    expect(of(' ?! ')).toEqual({key: '?!', name: '?!'});
    expect(groupTitles([])('Taxi to the market')).toEqual({key: 'taxi to the market', name: 'Taxi to the market'});
  });
});

it('the titles there were, each once, the most frequent first', () => {
  const rows = ['Taxi to the office', 'taxi to the market', 'Taxi to the market ', '', 'Bus'].map(title => ({title}));
  expect(distinctTitles(rows)).toEqual(['Taxi to the market', 'Bus', 'Taxi to the office']);
  expect(wordsKey('Taxi, to THE MARKET')).toBe('taxi to the market');
});
