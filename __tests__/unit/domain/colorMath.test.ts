/** Colours as numbers (Spent 3.3): the palette's pick and back, and how little a colour moves to be readable. */
import {
  contrast,
  darkerThan,
  fromLch,
  hexToHsv,
  hsvToHex,
  lighterThan,
  luminance,
  movedWith,
  readableOn,
  readHex,
  toLch,
} from '../../../src/domain/colorMath';

const SOME = ['#000000', '#FFFFFF', '#808080', '#FF0000', '#00FF00', '#0000FF', '#58C98C', '#1C3B65', '#F2C557'];

it('reads a code however it is typed, and nothing else', () => {
  expect(readHex(' 58c98c ')).toBe('#58C98C');
  expect(readHex('#abc')).toBe('#AABBCC');
  for (const wrong of ['', '#12', '#12345', 'green', '#GGGGGG', '#1234567']) {
    expect(readHex(wrong)).toBeNull();
  }
});

it.each(SOME)('%s comes back the same from the square and from lightness, chroma and hue', hex => {
  expect(hsvToHex(hexToHsv(hex))).toBe(hex);
  expect(fromLch(toLch(hex))).toBe(hex);
});

it('knows the palette by its corners', () => {
  expect(hexToHsv('#0000FF')).toEqual({h: 240, s: 1, v: 1});
  expect(hexToHsv('#808080').s).toBe(0);
  expect(hsvToHex({h: 60, s: 1, v: 1})).toBe('#FFFF00');
  expect(hsvToHex({h: 200, s: 0, v: 1})).toBe('#FFFFFF');
});

it('measures contrast as WCAG does', () => {
  expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
});

it('makes a colour lighter or darker only when it has to, and only as far', () => {
  expect(lighterThan('#FFFFFF', 0.5)).toBe('#FFFFFF');
  expect(darkerThan('#000000', 0.5)).toBe('#000000');
  const light = luminance(lighterThan('#0000FF', 0.4));
  expect(light).toBeGreaterThanOrEqual(0.4);
  expect(light).toBeLessThan(0.42);
  const dark = luminance(darkerThan('#FFFF00', 0.1));
  expect(dark).toBeLessThanOrEqual(0.1);
  expect(dark).toBeGreaterThan(0.09);
});

it('leaves a colour that reads as it is, and moves one that does not away from its ground', () => {
  expect(readableOn('#FFFFFF', ['#0B0F0D'], 4.5)).toBe('#FFFFFF');
  const onDark = readableOn('#101080', ['#0B0F0D', '#252E29'], 4.5);
  expect(contrast(onDark, '#252E29')).toBeGreaterThanOrEqual(4.5);
  const onLight = readableOn('#FFE000', ['#FFFFFF', '#EEF2EF'], 4.5);
  expect(contrast(onLight, '#EEF2EF')).toBeGreaterThanOrEqual(4.5);
});

it('keeps the step of a card above its page on another page', () => {
  const card = movedWith('#161C19', '#0B0F0D', '#0A1430');
  expect(toLch(card).l - toLch('#0A1430').l).toBeCloseTo(toLch('#161C19').l - toLch('#0B0F0D').l, 1);
  expect(toLch(card).h).toBeCloseTo(toLch('#0A1430').h, 1);
});
