import {isUsersCategoryOfKind} from './categoryKind';
import {isCalendarDay} from '../../domain/dates';
import {MAX_NOTE, MAX_TEXT} from '../../domain/limits';

/** What makes a plan (a block, a habit, a goal) impossible to store. */
export type PlanRule =
  | 'noTitle'
  | 'tooLong'
  | 'noDays'
  | 'notADay'
  | 'notATime'
  | 'endBeforeStart'
  | 'notAnExpenseCategory'
  | 'notANumber'
  | 'notAHabit';

/** A write refused because it would store an impossible plan. The forms check first; this is the net. */
export class PlanRuleError extends Error {
  readonly rule: PlanRule;
  constructor(rule: PlanRule) {
    super(`Plan rule broken: ${rule}`);
    this.name = 'PlanRuleError';
    this.rule = rule;
  }
}

export const refuseIf = (broken: boolean, rule: PlanRule): void => {
  if (broken) {
    throw new PlanRuleError(rule);
  }
};

/** A title that must say something, within what a backup may hold. */
export const assertTitle = (title: string | undefined): void => {
  refuseIf(title?.trim() === '', 'noTitle');
  assertText(title);
};

/** Words within the short bound; `long` for a note or a review. */
export const assertText = (words: string | undefined, long = false): void =>
  refuseIf((words?.length ?? 0) > (long ? MAX_NOTE : MAX_TEXT), 'tooLong');

export const assertDay = (day: string | null | undefined): void => refuseIf(!!day && !isCalendarDay(day), 'notADay');

/** A minute of the day, 0 to 1439. */
export const assertMinute = (minute: number | null | undefined): void =>
  refuseIf(typeof minute === 'number' && !(Number.isInteger(minute) && minute >= 0 && minute < 1440), 'notATime');

/** A finite number from `least` up. */
export const assertNumber = (value: number | null | undefined, least = 0): void =>
  refuseIf(typeof value === 'number' && !(Number.isFinite(value) && value >= least), 'notANumber');

export const assertPlanCategory = async (userId: string, categoryId: string | null | undefined): Promise<void> =>
  refuseIf(!!categoryId && !(await isUsersCategoryOfKind(userId, categoryId, 'expense')), 'notAnExpenseCategory');

/** Only the fields a patch really names, so `undefined` never overwrites a stored value. */
export const named = <T extends object>(patch: T): Partial<T> =>
  // The entries of T with some removed: a Partial<T>, which fromEntries cannot say.
  Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)) as Partial<T>;
