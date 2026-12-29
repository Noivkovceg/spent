import {wordsOf, WORD} from './looseTitle';
import {titleKey} from './titleKey';

/**
 * Titles that are one thing said more exactly: "Taxi to the market" and "Taxi to the office" are both the taxi.
 * What a goal covers, and what the review speaks of together. Pure.
 */

/** Words that join: what stands before one says enough alone ("taxi to…", "lunch with…"). */
const JOINING = new Set(
  'to from with for in at on of by and до от из с со к в во на за для по и ýa bilen üçin'.split(' '),
);
/** Words that say nothing about what was paid for, so sharing one is no likeness. */
const EMPTY = new Set(
  [
    'the a an my our his her your some any more other another extra first second third last next one two',
    'new old big small little good best fresh hot cold red white black green blue yellow',
    'pay paid payment buy bought get cost costs fee bill order monthly weekly daily yearly',
    'мой моя мои новый новая новое новые большой большая маленький маленькая красный красная белый белая',
    'черный черная чёрный чёрная зеленый зеленая зелёный зелёная оплата плата покупка купил купила другой другая',
    'täze köne uly kiçi gyzyl ak gara ýaşyl töleg meniň bir iki',
  ].flatMap(line => line.split(' ')),
);

/** A word a thing could be called by: not a filler, and not a number ("2 coffees", "10kg rice"). */
const names = (word: string): boolean => !JOINING.has(word) && !EMPTY.has(word) && !/^\d/.test(word);

/** A title said in at least so many payments together is a thing of its own. */
const LEAST_TIMES = 3;
/** With more than this much of them under one title, that title says it better than its first word. */
const ONE_RULES = 0.75;

/** The same for a title typed another way: other capitals, other signs between its words. */
export const wordsKey = (title: string): string => wordsOf(title).join(' ') || titleKey(title);

/** Whether `title` is `subject`, or begins with it: "Taxi" covers "Taxi to the market", not "Taxidermy" nor "Call a taxi". */
export const titleCovers = (subject: string, title: string): boolean => {
  if (titleKey(subject) === titleKey(title)) {
    return true;
  }
  const words = wordsOf(subject);
  const own = wordsOf(title);
  return words.length > 0 && words.every((word, i) => own[i] === word);
};

/** The first `count` words of a title as they were typed. */
const firstWords = (title: string, count: number): string => {
  const found = [...title.matchAll(WORD)];
  const last = found[count - 1];
  return last ? title.slice(found[0]?.index, last.index + last[0].length) : title.trim();
};

/** The titles among the rows, each once and as it was last given, the most frequent first. */
export const distinctTitles = (rows: readonly {title: string}[]): string[] => {
  const found = new Map<string, {title: string; times: number}>();
  for (const {title} of rows) {
    const key = wordsKey(title);
    if (key !== '') {
      found.set(key, {title: title.trim(), times: (found.get(key)?.times ?? 0) + 1});
    }
  }
  return [...found.values()].sort((a, b) => b.times - a.times || (a.title < b.title ? -1 : 1)).map(({title}) => title);
};

/** What a title is spoken of as: the same `key` is the same thing. */
export interface TitleGroup {
  key: string;
  /** Out of the title asked about, so it is written the way that one is. */
  name: string;
}

/**
 * How the rows' titles go together. A title that was used covers the longer ones that begin with it, as a
 * goal about it would. Titles that only share their first word go under that word when it could be the name of
 * a thing, no one of them is nearly all of it, and they are clearly alike: all in one category, or
 * all going on with a joining word ("Taxi to…").
 */
export const groupTitles = (
  rows: readonly {title: string; categoryId: string | null}[],
): ((title: string) => TitleGroup) => {
  const used = new Map<string, {words: string[]; times: number; categories: Set<string | null>}>();
  for (const {title, categoryId} of rows) {
    const words = wordsOf(title);
    const key = words.join(' ');
    const known = used.get(key) ?? {words, times: 0, categories: new Set()};
    known.times++;
    known.categories.add(categoryId);
    used.set(key, known);
  }

  const heads = new Set([...used.values()].filter(({words}) => words.some(names)).map(({words}) => words.join(' ')));
  const byFirst = new Map<string, Array<{words: string[]; times: number; categories: Set<string | null>}>>();
  for (const one of used.values()) {
    const [first] = one.words;
    if (first !== undefined && first.length >= 3 && names(first)) {
      byFirst.set(first, [...(byFirst.get(first) ?? []), one]);
    }
  }
  for (const [first, alike] of byFirst) {
    const times = alike.reduce((sum, one) => sum + one.times, 0);
    const most = Math.max(...alike.map(one => one.times));
    const inOneCategory = new Set(alike.flatMap(one => [...one.categories])).size === 1;
    const allJoined = alike.every(({words}) => JOINING.has(words[1] ?? ''));
    if (alike.length > 1 && times >= LEAST_TIMES && most <= ONE_RULES * times && (inOneCategory || allJoined)) {
      heads.add(first);
    }
  }

  return title => {
    const words = wordsOf(title);
    for (let count = 1; count < words.length; count++) {
      const key = words.slice(0, count).join(' ');
      if (heads.has(key)) {
        return {key, name: firstWords(title, count)};
      }
    }
    return {key: wordsKey(title), name: title.trim()};
  };
};
