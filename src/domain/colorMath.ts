/**
 * Colours as numbers (Spent 3.3): what the palette's square and strip pick (HSV), what the eye takes for
 * the same colour lighter or darker (OKLCH), and how well one reads on another (WCAG).
 */

/** Hue 0 to 360, the other two 0 to 1. */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

/** Lightness 0 to 1, chroma from 0 (grey), hue in radians. */
export interface Lch {
  l: number;
  c: number;
  h: number;
}

type Three = readonly [number, number, number];

const between = (low: number, value: number, high: number): number => Math.min(high, Math.max(low, value));

const rgbOf = (hex: string): Three => {
  const part = (from: number): number => Number.parseInt(hex.slice(from, from + 2), 16) / 255;
  return [part(1), part(3), part(5)];
};

const hexOf = (rgb: Three): string =>
  `#${rgb
    .map(part =>
      Math.round(between(0, part, 1) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
    .toUpperCase()}`;

/** `#RGB` or `#RRGGBB`, with or without the #, as `#RRGGBB`; null for anything else. */
export const readHex = (typed: string): string | null => {
  const digits = typed.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{6}$/.test(digits)) {
    return `#${digits}`;
  }
  return /^[0-9A-F]{3}$/.test(digits) ? `#${[...digits].map(digit => digit + digit).join('')}` : null;
};

export const hsvToHex = ({h, s, v}: Hsv): string => {
  const part = (n: number): number => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return hexOf([part(5), part(3), part(1)]);
};

export const hexToHsv = (hex: string): Hsv => {
  const [r, g, b] = rgbOf(hex);
  const most = Math.max(r, g, b);
  const spread = most - Math.min(r, g, b);
  if (spread === 0) {
    return {h: 0, s: 0, v: most};
  }
  const sixth = most === r ? (g - b) / spread : most === g ? 2 + (b - r) / spread : 4 + (r - g) / spread;
  return {h: (sixth * 60 + 360) % 360, s: spread / most, v: most};
};

const toLinear = (part: number): number => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);
const fromLinear = (part: number): number =>
  part <= 0.0031308 ? part * 12.92 : 1.055 * Math.max(0, part) ** (1 / 2.4) - 0.055;

/** WCAG's relative luminance, 0 (black) to 1 (white). */
export const luminance = (hex: string): number => {
  const [r, g, b] = rgbOf(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
};

/** WCAG's contrast of two colours, 1 to 21. */
export const contrast = (one: string, other: string): number => {
  const a = luminance(one) + 0.05;
  const b = luminance(other) + 0.05;
  return a > b ? a / b : b / a;
};

export const toLch = (hex: string): Lch => {
  const [r, g, b] = rgbOf(hex);
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(a, bb),
    h: Math.atan2(bb, a),
  };
};

const lchToRgb = ({l, c, h}: Lch): Three => {
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const ll = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mm = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const ss = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    fromLinear(4.0767416621 * ll - 3.3077115913 * mm + 0.2309699292 * ss),
    fromLinear(-1.2684380046 * ll + 2.6097574011 * mm - 0.3413193965 * ss),
    fromLinear(-0.0041960863 * ll - 0.7034186147 * mm + 1.707614701 * ss),
  ];
};

const shows = (rgb: Three): boolean => rgb.every(part => part >= -0.0005 && part <= 1.0005);

const STEPS = 12;

/** The colour; a screen that cannot show so much of it gets as much as it can, equally light. */
export const fromLch = ({l, c, h}: Lch): string => {
  const light = between(0, l, 1);
  const full = lchToRgb({l: light, c, h});
  if (shows(full)) {
    return hexOf(full);
  }
  let low = 0;
  let high = c;
  for (let step = 0; step < STEPS; step++) {
    const middle = (low + high) / 2;
    if (shows(lchToRgb({l: light, c: middle, h}))) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return hexOf(lchToRgb({l: light, c: low, h}));
};

/** The same colour made just light enough (`atLeast`), or just dark enough (`atMost`), for a luminance. */
const atLuminance = (hex: string, target: number, side: 'atLeast' | 'atMost'): string => {
  const {c, h} = toLch(hex);
  let low = 0;
  let high = 1;
  for (let step = 0; step < STEPS; step++) {
    const middle = (low + high) / 2;
    if (luminance(fromLch({l: middle, c, h})) < target) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return fromLch({l: side === 'atLeast' ? high : low, c, h});
};

export const lighterThan = (hex: string, least: number): string =>
  luminance(hex) >= least ? hex : atLuminance(hex, Math.min(1, least), 'atLeast');

export const darkerThan = (hex: string, most: number): string =>
  luminance(hex) <= most ? hex : atLuminance(hex, Math.max(0, most), 'atMost');

/** Grounds lighter than this take dark words, darker ones light words. */
const MIDDLE = 0.18;

/** The colour itself where it reads on every ground; otherwise as little lighter or darker as it takes. */
export const readableOn = (hex: string, grounds: readonly string[], least: number): string => {
  const lights = grounds.map(luminance);
  return lights.reduce((sum, light) => sum + light, 0) / lights.length > MIDDLE
    ? darkerThan(hex, (Math.min(...lights) + 0.05) / least - 0.05)
    : lighterThan(hex, (Math.max(...lights) + 0.05) * least - 0.05);
};

/** `token` as far from `to` as it was from `from`, in `to`'s colour: a card keeps its step above another page. */
export const movedWith = (token: string, from: string, to: string): string => {
  const picked = toLch(to);
  return fromLch({l: picked.l + toLch(token).l - toLch(from).l, c: picked.c, h: picked.h});
};
