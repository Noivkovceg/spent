/** The names of the papers, each a word of the app's, and the time of an entry as the phone's clock says it. */
import en from '../../../../src/i18n/locales/en.json';
import {DIARY_COLORS} from '../../../../src/domain/diary';
import {PAPER_NAMES, clockOf} from '../../../../src/features/diary/diaryText';
import {resetLocalizeMock, setMockUses24HourClock} from '../../../harness/mocks/localize';

afterEach(resetLocalizeMock);

it('every paper has a name of its own', () => {
  const words = en as unknown as Record<string, Record<string, string>>;
  const names = DIARY_COLORS.map(color => {
    const [space = '', key = ''] = PAPER_NAMES[color].split('.');
    return words[space]?.[key];
  });
  expect(names).not.toContain(undefined);
  expect(new Set(names).size).toBe(DIARY_COLORS.length);
});

it('says a time as the phone does', () => {
  setMockUses24HourClock(true);
  expect(clockOf('2026-11-06', 14 * 60 + 5)).toBe('14:05');
  setMockUses24HourClock(false);
  expect(clockOf('2026-11-06', 14 * 60 + 5)).toBe('2:05 PM');
});
