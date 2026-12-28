/** What a plan (a block, a habit, a goal) may hold: the net under the forms. */
import {
  assertDay,
  assertMinute,
  assertNumber,
  assertText,
  assertTitle,
  named,
} from '../../../../src/data/services/planRules';
import {MAX_NOTE, MAX_TEXT} from '../../../../src/domain/limits';

const ruleOf = (check: () => void): string | null => {
  try {
    check();
    return null;
  } catch (error) {
    return (error as {rule: string}).rule;
  }
};

it('a title says something and fits a backup; one left alone is not judged', () => {
  expect(ruleOf(() => assertTitle('  '))).toBe('noTitle');
  expect(ruleOf(() => assertTitle('x'.repeat(MAX_TEXT + 1)))).toBe('tooLong');
  expect([ruleOf(() => assertTitle('Work')), ruleOf(() => assertTitle(undefined))]).toEqual([null, null]);
});

it('a note may be longer than a title', () => {
  const long = 'x'.repeat(MAX_TEXT + 1);
  expect([ruleOf(() => assertText(long)), ruleOf(() => assertText(long, true))]).toEqual(['tooLong', null]);
  expect(ruleOf(() => assertText('x'.repeat(MAX_NOTE + 1), true))).toBe('tooLong');
});

it('a day is on the calendar and a minute in the day', () => {
  expect(ruleOf(() => assertDay('2026-02-30'))).toBe('notADay');
  expect([ruleOf(() => assertDay('2026-02-28')), ruleOf(() => assertDay(null))]).toEqual([null, null]);
  expect([-1, 1440, 9.5].map(minute => ruleOf(() => assertMinute(minute)))).toEqual(Array(3).fill('notATime'));
  expect([0, 1439, null].map(minute => ruleOf(() => assertMinute(minute)))).toEqual([null, null, null]);
});

it('a figure is a number from the least allowed', () => {
  expect([Number.NaN, Infinity, -1].map(value => ruleOf(() => assertNumber(value)))).toEqual(
    Array(3).fill('notANumber'),
  );
  expect(ruleOf(() => assertNumber(0, 1))).toBe('notANumber');
  expect(ruleOf(() => assertNumber(1, 1))).toBeNull();
});

it('a patch carries only what it names; null is a value', () => {
  expect(named({title: 'Work', color: undefined, categoryId: null})).toEqual({title: 'Work', categoryId: null});
});
