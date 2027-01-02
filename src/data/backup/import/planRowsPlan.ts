import type {ExportData} from '../export/format';

/**
 * The v8 lists of a backup as a restore writes them (blocks, habits, goals and reviews), v10's screen
 * time, v11's diary and v13's apps. Pure, like the rest of the planner. A row that names a schedule line or a habit the file lacks is not lost: a block
 * becomes one with no rule, a goal one about no habit; only a habit's day needs its habit.
 */

type Row<K extends keyof ExportData> = ExportData[K][number];

interface Stamps {
  createdAt: number;
  updatedAt: number;
}

/** A file's row with its category by name, or null, and its times filled in. */
type Planned<T> = Omit<T, 'category' | 'createdAt' | 'updatedAt'> & Stamps & {categoryName: string | null};

export interface PlannedRows {
  blockRules: Array<Planned<Row<'blockRules'>>>;
  blocks: Array<Planned<Row<'blocks'>>>;
  habits: Array<Planned<Row<'habits'>>>;
  habitEntries: Array<Planned<Row<'habitEntries'>>>;
  timeGoals: Array<Planned<Row<'timeGoals'>>>;
  monthGoals: Array<Planned<Row<'monthGoals'>>>;
  monthReviews: Array<Planned<Row<'monthReviews'>>>;
  screenDays: Array<Planned<Row<'screenDays'>>>;
  diaryEntries: Array<Planned<Row<'diaryEntries'>>>;
  appKinds: Array<Planned<Row<'appKinds'>>>;
}

const planned = <T extends {category?: {name: string} | undefined; createdAt?: number; updatedAt?: number}>(
  row: T,
  now: number,
): Planned<T> => {
  const {category, createdAt, updatedAt, ...rest} = row;
  return {
    ...rest,
    categoryName: category?.name ?? null,
    createdAt: createdAt ?? now,
    updatedAt: updatedAt ?? createdAt ?? now,
  };
};

/** The rows with a key met before left out. */
const firstOfEach = <T>(rows: readonly T[], keyOf: (row: T) => string): T[] => {
  const seen = new Set<string>();
  return rows.filter(row => {
    const key = keyOf(row);
    return seen.has(key) ? false : seen.add(key) !== undefined;
  });
};

export const planRows = (data: ExportData, now: number): PlannedRows => {
  const blockRules = firstOfEach(data.blockRules, rule => rule.ref);
  const habits = firstOfEach(data.habits, habit => habit.ref);
  const rules = new Set(blockRules.map(rule => rule.ref));
  const known = new Set(habits.map(habit => habit.ref));
  return {
    blockRules: blockRules.map(rule => planned(rule, now)),
    blocks: data.blocks.map(block =>
      planned({...block, rule: block.rule !== undefined && rules.has(block.rule) ? block.rule : undefined}, now),
    ),
    habits: habits.map(habit => planned(habit, now)),
    // A habit has one entry a day.
    habitEntries: firstOfEach(
      data.habitEntries.filter(entry => known.has(entry.habit)),
      entry => `${entry.habit} ${entry.day}`,
    ).map(entry => planned(entry, now)),
    timeGoals: data.timeGoals.map(goal => planned(goal, now)),
    monthGoals: data.monthGoals.map(goal =>
      planned({...goal, habit: goal.habit !== undefined && known.has(goal.habit) ? goal.habit : undefined}, now),
    ),
    monthReviews: firstOfEach(data.monthReviews, review => review.month).map(review => planned(review, now)),
    screenDays: firstOfEach(data.screenDays, row => row.day).map(row => planned(row, now)),
    diaryEntries: data.diaryEntries.map(entry => planned(entry, now)),
    appKinds: firstOfEach(data.appKinds, row => row.app).map(row => planned(row, now)),
  };
};

/** The categories these rows name; the restore makes any the file does not list. */
export const categoriesNamed = (rows: PlannedRows): string[] =>
  [...rows.blockRules, ...rows.blocks, ...rows.habits, ...rows.timeGoals, ...rows.monthGoals].flatMap(row =>
    row.categoryName === null ? [] : [row.categoryName],
  );
