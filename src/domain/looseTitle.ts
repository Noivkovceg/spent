/**
 * Titles that mean the same thing without being the same: "taxi home" is a taxi, "ТАКСИ" is "такси".
 * Only for guessing a category when the exact title (domain/titleKey) was never used: a wrong guess
 * costs a tap, so a word must be shared whole, or nearly.
 */

/** A word: all but what stands between them. Spelled out: not every phone's engine knows the letter classes of Unicode. */
export const WORD = /[^\s.,;:!?()[\]{}"'«»“”„‘’/\\|+&*#@_=<>–—-]+/g;

/** A title's words, in small letters. */
export const wordsOf = (title: string): string[] => title.toLowerCase().match(WORD) ?? [];

/** A word that says something: not a number, not a "to" or an "и". */
const tells = (word: string): boolean => word.length >= 3 && !/^\d+$/.test(word);

/** The same word, or the same with a short ending: "taxi" and "taxis", "книга" and "книги" are close enough. */
const sameWord = (a: string, b: string): boolean => {
  if (a === b) {
    return true;
  }
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length < 4 || long.length - short.length > 2) {
    return false;
  }
  // The last letter may differ when both are long enough to be told apart without it.
  const stem = short.length >= 5 ? short.slice(0, -1) : short;
  return long.startsWith(stem);
};

/**
 * The candidate most like what was typed, or null. One of the two must hold all the words of the
 * other. The more words shared the better, then the fewer left over, then the one named first in what
 * was typed ("taxi home" is a taxi before it is a home), then the first given (the newest).
 */
export const closestTitle = <T extends {title: string}>(typed: string, candidates: readonly T[]): T | null => {
  const words = wordsOf(typed);
  let best: {item: T; score: readonly [number, number, number]} | null = null;
  for (const item of words.some(tells) ? candidates : []) {
    const known = wordsOf(item.title);
    const [few, many] = known.length <= words.length ? [known, words] : [words, known];
    if (!few.some(tells) || !few.every(word => many.some(other => sameWord(word, other)))) {
      continue;
    }
    const first = words.findIndex(word => known.some(other => sameWord(word, other)));
    const score = [few.length, few.length - many.length, -first] as const;
    const better = best === null ? 1 : score.map((part, i) => part - (best?.score[i] ?? 0)).find(d => d !== 0);
    if (better !== undefined && better > 0) {
      best = {item, score};
    }
  }
  return best?.item ?? null;
};
