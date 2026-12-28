/** Rows by a number, then by all they hold: the same data always comes out in the same order. */
export const inFixedOrder = <T extends {body: object}>(rows: T[], by: (row: T) => number): T[] =>
  rows
    .map(row => ({row, at: by(row), key: JSON.stringify(row.body)}))
    .sort((a, b) => a.at - b.at || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map(({row}) => row);
