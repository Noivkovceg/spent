import {closestTitle} from '../../../src/domain/looseTitle';

const known = (...titles: string[]) => titles.map(title => ({title}));

describe('the title most like the one typed', () => {
  it.each([
    ['taxi home', 'Taxi', 'one word more'],
    ['Taxi', 'Taxi to the airport', 'some words fewer'],
    ['ТАКСИ', 'такси', 'the other case, in Cyrillic'],
    ['Такси домой', 'Такси', 'a word more, in Cyrillic'],
    ['книги', 'Книга', 'another ending'],
    ['taxis', 'taxi', 'a plural'],
    ['Bus, 42', 'bus 42', 'other signs between the words'],
  ])('%s finds %s: %s', (typed, title) => {
    expect(closestTitle(typed, known('Bread', title, 'Rent'))?.title).toBe(title);
  });

  it.each([
    ['taxi', 'tax', 'a shorter word is another word'],
    ['tea', 'team', 'three letters are too few to guess an ending from'],
    ['taxi home', 'taxi airport', 'each has a word of its own'],
    ['to work', 'to bed', 'a word like "to" says nothing'],
    ['42', 'bus 42', 'a number says nothing'],
    ['', 'Taxi', 'nothing typed'],
    ['car', 'carpet', 'only a beginning'],
  ])('%s does not find %s: %s', (typed, title) => {
    expect(closestTitle(typed, known(title))).toBeNull();
  });

  it('prefers more words in common, then fewer left over, then the word that comes first, then the newest', () => {
    expect(closestTitle('taxi home late', known('taxi', 'taxi home'))?.title).toBe('taxi home');
    expect(closestTitle('taxi', known('taxi to the airport', 'taxi home'))?.title).toBe('taxi home');
    expect(closestTitle('taxi home', known('Home', 'Taxi'))?.title).toBe('Taxi');
    const twice = [
      {title: 'Taxi', id: 'newest'},
      {title: 'taxi', id: 'older'},
    ];
    expect(closestTitle('taxi home', twice)?.id).toBe('newest');
  });
});
