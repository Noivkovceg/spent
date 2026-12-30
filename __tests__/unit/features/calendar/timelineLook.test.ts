/** The time line's measures at any text size, and how its hours are named on either clock. */
import {
  anyHourLabel,
  hourHeight,
  leastHeight,
  nameFit,
  timelineScale,
} from '../../../../src/features/calendar/timelineLook';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../harness/mocks/localize';

afterEach(resetLocalizeMock);

it('grows with the phone’s text size up to a point, and a quarter of an hour is never less than a line of words', () => {
  expect(timelineScale(0.85)).toBe(1);
  expect(timelineScale(1.3)).toBe(1.3);
  expect(timelineScale(2)).toBe(timelineScale(3));
  for (const fontScale of [0.85, 1, 1.3, 2]) {
    expect(leastHeight(fontScale)).toBeLessThanOrEqual(hourHeight(fontScale) / 4 + 1);
  }
});

it('names an hour the way the phone does, short on a clock of twelve', () => {
  setMockUses24HourClock(true);
  expect(anyHourLabel(9)).toBe('09:00');
  setMockUses24HourClock(false);
  expect(anyHourLabel(9)).not.toContain(':00');
});

it('writes a name smaller, then down the card, before it breaks a word', () => {
  expect(nameFit('Reading', 80, 1)).toBe('meta');
  expect(nameFit('Reading', 50, 1)).toBe('micro');
  expect(nameFit('Reading', 30, 1)).toBe('down');
  // It is the longest word that counts, and larger text needs more room.
  expect(nameFit('Way to the sea', 30, 1)).toBe('meta');
  expect(nameFit('Reading', 80, 1.6)).toBe('micro');
});
