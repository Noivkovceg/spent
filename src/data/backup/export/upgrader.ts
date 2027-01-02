import {sanitizeString, DEFAULTS} from '../../../domain/sanitize';
import {COLOR_REMAP} from '../../dataMigrations/colorRemap';
import {CURRENT_EXPORT_VERSION, type ExportData} from './format';
import {sortOrderAt} from '../../../domain/categoryOrder';

/**
 * A file's data before upgrading: files older than v4 have no budgets, older
 * than v5 no accounts or incomes, older than v6 no transfers or checkpoints
 * (validation defaults every later list to []).
 */
type LaterList =
  | 'budgets'
  | 'accounts'
  | 'incomes'
  | 'transfers'
  | 'checkpoints'
  | 'recurring'
  | 'tasks'
  | 'timeEntries'
  | 'blockRules'
  | 'blocks'
  | 'habits'
  | 'habitEntries'
  | 'timeGoals'
  | 'monthGoals'
  | 'monthReviews'
  | 'screenDays'
  | 'diaryEntries'
  | 'appKinds';
type RawExportData = Omit<ExportData, LaterList> & Partial<Pick<ExportData, LaterList>>;

interface RawExport {
  key: string;
  version?: number;
  data: RawExportData;
}

/**
 * Upgrades an imported export file to the current format version.
 * Applies sequential transformations: v0→v1, v1→v2, etc.
 *
 * Legacy files (exported before versioning) have no `version` field
 * and are treated as version 0.
 */
export const upgradeExportData = (raw: RawExport): ExportData => {
  let data = raw.data;
  let version = raw.version ?? 0;

  if (version < 1) {
    data = upgradeV0toV1(data);
    version = 1;
  }

  if (version < 2) {
    data = upgradeV1toV2(data);
    version = 2;
  }

  if (version < 3) {
    data = upgradeV2toV3(data);
    version = 3;
  }

  // v3 → v4 added the budgets table; older files have none.
  if (version < 4) {
    data = {...data, budgets: data.budgets ?? []};
    version = 4;
  }

  if (version < 5) {
    data = upgradeV4toV5(data);
    version = 5;
  }

  // v5 → v6 (3.0) added transfers and checkpoints (defaulted to none below) and an optional
  // account on debts, which an older debt lacks because it touched none. No row changes.
  if (version < 6) {
    version = 6;
  }

  // v6 → v7 (Spent) added tasks and time entries (defaulted to none below) and the entry an expense
  // was paid during, which an older expense lacks because there was none. No row changes.
  if (version < 7) {
    version = 7;
  }

  // v7 → v8 (Spent) added blocks, habits, goals and reviews (defaulted to none below), and what a task
  // needs to be planned, which an older task lacks because nobody had said it. No row changes.
  if (version < 8) {
    version = 8;
  }

  // v8 → v9 (Spent) added what was handed over in another currency, which an older entry lacks because
  // it was in the user's own. No row changes.
  if (version < 9) {
    version = 9;
  }

  // v9 → v10 (Spent) added screen time (defaulted to none below). No row changes.
  if (version < 10) {
    version = 10;
  }

  // v10 → v11 (Spent) added the diary (defaulted to none below). No row changes.
  if (version < 11) {
    version = 11;
  }

  // v11 → v12 (Spent) added when each app was in front, which an older day lacks because only how long
  // was kept. No row changes.
  if (version < 12) {
    version = 12;
  }

  // v12 → v13 (Spent) added a payment's pictures, which an older one lacks because there were none, and what
  // apps are for (defaulted to none below). No row changes.
  if (version < 13) {
    version = 13;
  }

  const upgraded: ExportData = {
    ...data,
    budgets: data.budgets ?? [],
    accounts: data.accounts ?? [],
    incomes: data.incomes ?? [],
    transfers: data.transfers ?? [],
    checkpoints: data.checkpoints ?? [],
    // v6 (P9): rules; older files have none.
    recurring: data.recurring ?? [],
    tasks: data.tasks ?? [],
    timeEntries: data.timeEntries ?? [],
    blockRules: data.blockRules ?? [],
    blocks: data.blocks ?? [],
    habits: data.habits ?? [],
    habitEntries: data.habitEntries ?? [],
    timeGoals: data.timeGoals ?? [],
    monthGoals: data.monthGoals ?? [],
    monthReviews: data.monthReviews ?? [],
    screenDays: data.screenDays ?? [],
    diaryEntries: data.diaryEntries ?? [],
    appKinds: data.appKinds ?? [],
  };

  if (__DEV__ && version < CURRENT_EXPORT_VERSION) {
    console.warn(`Export format v${version} is behind current v${CURRENT_EXPORT_VERSION}`);
  }

  return upgraded;
};

/**
 * v4 → v5: categories gain the order the user saw (their position in the
 * file, by domain/categoryOrder's sortOrderAt). `kind` is already 'expense' from
 * validation; accounts and incomes are []; the planner creates the default
 * account and derives entry timestamps from their dates.
 */
const upgradeV4toV5 = (data: RawExportData): RawExportData => ({
  ...data,
  categories: data.categories.map((c, index) => ({...c, sortOrder: c.sortOrder ?? sortOrderAt(index)})),
  accounts: data.accounts ?? [],
  incomes: data.incomes ?? [],
});

/** Shared sanitization pass for icon/color/type across categories and debtors. */
const sanitizeEntities = (data: RawExportData): RawExportData => ({
  ...data,
  categories: data.categories.map(c => ({
    ...c,
    icon: sanitizeString(c.icon, DEFAULTS.icon),
    color: sanitizeString(c.color, DEFAULTS.color),
  })),
  debtors: data.debtors.map(d => ({
    ...d,
    icon: sanitizeString(d.icon, DEFAULTS.icon),
    type: sanitizeString(d.type, DEFAULTS.type),
    color: sanitizeString(d.color, DEFAULTS.color),
  })),
});

/**
 * v0 → v1: Sanitize poisoned icon/color values in categories and debtors.
 * Legacy exports stored literal "null" strings for missing icon/color.
 */
const upgradeV0toV1 = (data: RawExportData): RawExportData => sanitizeEntities(data);

/**
 * v1 → v2: Aligns with DB schema v2. Same entity shape — re-sanitize pass
 * to guarantee all values meet the v2 contract.
 */
const upgradeV1toV2 = (data: RawExportData): RawExportData => sanitizeEntities(data);

const remapColor = (color: string | undefined): string | undefined => {
  if (!color) {
    return color;
  }
  return COLOR_REMAP[color.toUpperCase()] ?? color;
};

/**
 * v2 → v3: WCAG 2.2 color compliance. Remaps old category/debtor colors
 * to the new accessible palette. Colors not in the remap table are untouched.
 */
const upgradeV2toV3 = (data: RawExportData): RawExportData => ({
  ...data,
  categories: data.categories.map(c => ({
    ...c,
    color: remapColor(c.color),
  })),
  debtors: data.debtors.map(d => ({
    ...d,
    color: remapColor(d.color),
  })),
});
