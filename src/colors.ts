// Color utilities for the Material You Colors extension.
// Perceptual blending uses the standard Oklab color space.

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Oklab {
  L: number;
  a: number;
  b: number;
}

export function parseHex(hex: string): Rgb {
  if (typeof hex !== "string") {
    throw new Error(`Invalid hex color: ${String(hex)}`);
  }
  const clean = hex.replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return {
    r: parseInt(clean.substring(0, 2), 16),
    g: parseInt(clean.substring(2, 4), 16),
    b: parseInt(clean.substring(4, 6), 16),
  };
}

export function toHex({ r, g, b }: Rgb): string {
  const clamp = (n: number) =>
    Number.isFinite(n) ? Math.max(0, Math.min(255, Math.round(n))) : 0;
  return `#${clamp(r).toString(16).padStart(2, "0")}${clamp(g)
    .toString(16)
    .padStart(2, "0")}${clamp(b).toString(16).padStart(2, "0")}`;
}

function srgbToLinear(c: number): number {
  const v = (Number.isFinite(c) ? Math.max(0, Math.min(255, c)) : 0) / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  const linear = Number.isFinite(c) ? Math.max(0, Math.min(1, c)) : 0;
  const v =
    linear <= 0.0031308
      ? linear * 12.92
      : 1.055 * Math.pow(linear, 1 / 2.4) - 0.055;
  return v * 255;
}

function cbrt(n: number): number {
  return Math.cbrt(n);
}

function cube(n: number): number {
  return n * n * n;
}

// Linear sRGB -> Oklab
export function rgbToOklab({ r, g, b }: Rgb): Oklab {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const lp = cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const mp = cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const sp = cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  return {
    L: 0.2104542553 * lp + 0.7936177850 * mp - 0.0040720468 * sp,
    a: 1.9779984951 * lp - 2.4285922050 * mp + 0.4505937099 * sp,
    b: 0.0259040371 * lp + 0.7827717662 * mp - 0.8086757660 * sp,
  };
}

// Oklab -> linear sRGB
export function oklabToRgb({ L, a, b }: Oklab): Rgb {
  const lp = L + 0.3963377774 * a + 0.2158037573 * b;
  const mp = L - 0.1055613458 * a - 0.0638541728 * b;
  const sp = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = cube(lp);
  const m = cube(mp);
  const s = cube(sp);

  return {
    r: linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
  };
}

/**
 * Blend two colors in Oklab. `t` is the ratio of `b` (0 = a, 1 = b).
 */
export function mixOklab(a: string, b: string, t: number): string {
  const ca = rgbToOklab(parseHex(a));
  const cb = rgbToOklab(parseHex(b));
  const tClamped = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0;
  return toHex(
    oklabToRgb({
      L: ca.L * (1 - tClamped) + cb.L * tClamped,
      a: ca.a * (1 - tClamped) + cb.a * tClamped,
      b: ca.b * (1 - tClamped) + cb.b * tClamped,
    })
  );
}

/**
 * Relative luminance of an sRGB color, used for contrast calculations.
 */
export function luminance(hex: string): number {
  const { r, g, b } = parseHex(hex);
  return (
    0.2126 * srgbToLinear(r) +
    0.7152 * srgbToLinear(g) +
    0.0722 * srgbToLinear(b)
  );
}

/**
 * WCAG contrast ratio between two colors.
 */
export function contrastRatio(a: string, b: string): number {
  const l1 = luminance(a) + 0.05;
  const l2 = luminance(b) + 0.05;
  return Math.max(l1, l2) / Math.min(l1, l2);
}

/**
 * Blend `color` towards `target` until it has at least `minContrast`
 * against `background`. For light themes `target` is typically black,
 * for dark themes it is typically white.
 */
export function ensureContrast(
  color: string,
  background: string,
  minContrast: number,
  target: string,
  step = 0.02,
  maxSteps = 100
): string {
  if (contrastRatio(color, background) >= minContrast) {
    return color;
  }

  const boundedStep = Number.isFinite(step)
    ? Math.max(1 / 255, Math.min(1, step))
    : 0.02;
  const boundedSteps = Number.isFinite(maxSteps)
    ? Math.max(1, Math.floor(maxSteps))
    : 100;
  for (let i = 1; i <= boundedSteps; i++) {
    const current = mixOklab(color, target, Math.min(1, i * boundedStep));
    if (contrastRatio(current, background) >= minContrast) {
      return current;
    }
  }

  const targetContrast = contrastRatio(target, background);
  if (targetContrast >= minContrast) {
    return target;
  }

  const fallback =
    contrastRatio("#000000", background) >= contrastRatio("#ffffff", background)
      ? "#000000"
      : "#ffffff";
  for (let i = 1; i <= 255; i++) {
    const current = mixOklab(color, fallback, i / 255);
    if (contrastRatio(current, background) >= minContrast) {
      return current;
    }
  }
  return fallback;
}

/**
 * Darken a color by mixing it with black in Oklab.
 */
export function darken(color: string, amount: number): string {
  return mixOklab(color, "#000000", amount);
}

/**
 * Lighten a color by mixing it with white in Oklab.
 */
export function lighten(color: string, amount: number): string {
  return mixOklab(color, "#ffffff", amount);
}
