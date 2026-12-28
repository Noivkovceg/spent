/** A stored word as one of the words it may be; a row from a newer build falls back to the first. */
export const oneOf = <T extends string>(words: readonly [T, ...T[]], value: string): T =>
  words.find(word => word === value) ?? words[0];
