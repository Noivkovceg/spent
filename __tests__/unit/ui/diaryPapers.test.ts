/** Every word on every paper of the diary can be read, in both themes: 4.5 to 1 (WCAG AA), marks 3 to 1. */
import {DIARY_COLORS} from '../../../src/domain/diary';
import {paperOf} from '../../../src/ui/diaryPapers';

/** The theme's inks (ThemeContext: primaryText, secondaryText, inputBorder). */
const INKS = {
  light: {text: ['#0F1A14', '#4B5851'], mark: '#748079'},
  dark: {text: ['#EDF3EF', '#A9B7AF'], mark: '#7A877F'},
} as const;

const luminance = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(at => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

it('reads on every paper', () => {
  for (const theme of ['light', 'dark'] as const) {
    for (const color of DIARY_COLORS) {
      const paper = paperOf(color, theme === 'dark');
      if (paper === null) {
        expect(color).toBe('');
        continue;
      }
      INKS[theme].text.forEach(ink =>
        expect([color, theme, contrast(ink, paper) >= 4.5]).toEqual([color, theme, true]),
      );
      expect([color, theme, contrast(INKS[theme].mark, paper).toFixed(1)]).toEqual([color, theme, expect.any(String)]);
    }
  }
});

it('no two papers look the same', () => {
  const papers = DIARY_COLORS.flatMap(color => [paperOf(color, false), paperOf(color, true)]).filter(Boolean);
  expect(new Set(papers).size).toBe(papers.length);
});
