/** A day as a number and back: exact over leap years and clock changes. */
import {dayNumberOf, dayOfNumber} from '../../../src/domain/dayNumber';

it('counts days from 1 January 1970 and gives the same day back', () => {
  expect(dayNumberOf('1970-01-01')).toBe(0);
  expect(dayNumberOf('2026-12-28')).toBe(20815);
  expect(dayOfNumber(20815)).toBe('2026-12-28');
  expect(dayOfNumber(-1)).toBe('1969-12-31');
});

it('steps by one across a leap day and a clock change', () => {
  expect(dayNumberOf('2028-03-01') - dayNumberOf('2028-02-28')).toBe(2);
  expect(dayNumberOf('2026-03-30') - dayNumberOf('2026-03-28')).toBe(2);
});
