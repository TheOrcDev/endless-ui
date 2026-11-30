/**
 * Small colour toolkit for the UI rules: hex ⇄ sRGB, OKLab blending that
 * matches CSS `color-mix(in oklab, …)`, and WCAG 2 contrast ratios.
 */

type RGBA = { r: number; g: number; b: number; a: number }; // 0..1, gamma-encoded sRGB

export function parseHex(hex: string): RGBA {
  const h = hex.replace("#", "");
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
  return { r: n(0), g: n(2), b: n(4), a: h.length >= 8 ? n(6) : 1 };
}

export function toHex({ r, g, b }: RGBA): string {
  const c = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055);

type Lab = [number, number, number];

function toOklab({ r, g, b }: RGBA): Lab {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([L, A, B]: Lab): RGBA {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return {
    r: fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    a: 1,
  };
}

/** Flatten a translucent colour onto an opaque one (what the eye sees). */
function over(fg: RGBA, bg: RGBA): RGBA {
  const a = fg.a;
  return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
}

const opaque = (c: RGBA): RGBA => ({ ...c, a: 1 });

/** Same result as CSS `color-mix(in oklab, a pct%, b)`, as a hex string. */
export function mixHex(a: string, b: string, pct: number): string {
  const [x, y] = [toOklab(opaque(parseHex(a))), toOklab(opaque(parseHex(b)))];
  const t = pct / 100;
  return toHex(fromOklab([x[0] * t + y[0] * (1 - t), x[1] * t + y[1] * (1 - t), x[2] * t + y[2] * (1 - t)]));
}

/** Perceptual distance between two colours (Euclidean in OKLab). */
export function colorDistance(a: string, b: string): number {
  const [x, y] = [toOklab(opaque(parseHex(a))), toOklab(opaque(parseHex(b)))];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

function luminance(c: RGBA): number {
  return 0.2126 * toLinear(c.r) + 0.7152 * toLinear(c.g) + 0.0722 * toLinear(c.b);
}

/** WCAG 2 contrast ratio (1–21). A translucent foreground is flattened onto the background. */
export function contrastRatio(fg: string, bg: string): number {
  const b = opaque(parseHex(bg));
  const [l1, l2] = [luminance(over(parseHex(fg), b)), luminance(b)];
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

const minRatio = (fg: string, bgs: readonly string[]) => Math.min(...bgs.map((bg) => contrastRatio(fg, bg)));

/**
 * Return `fg` unchanged if it reaches `min` against every background;
 * otherwise the smallest OKLab step from `fg` toward white or black that
 * does (keeping as much of its hue as possible). `ok` is false when even
 * pure white/black can't reach `min` against all backgrounds.
 */
export function ensureContrast(fg: string, bgs: readonly string[], min: number): { color: string; ok: boolean; changed: boolean } {
  if (minRatio(fg, bgs) >= min) return { color: fg, ok: true, changed: false };
  const start = toOklab(over(parseHex(fg), opaque(parseHex(bgs[0]))));
  const toward = (target: Lab, t: number) => toHex(fromOklab([0, 1, 2].map((i) => start[i] + (target[i] - start[i]) * t) as Lab));
  let best: { color: string; t: number } | null = null;
  for (const target of [toOklab(parseHex("#ffffff")), toOklab(parseHex("#000000"))]) {
    if (minRatio(toward(target, 1), bgs) < min) continue;
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (minRatio(toward(target, mid), bgs) >= min) hi = mid;
      else lo = mid;
    }
    if (!best || hi < best.t) best = { color: toward(target, hi), t: hi };
  }
  if (best) return { color: best.color, ok: true, changed: true };
  const fallback = ["#ffffff", "#000000"].sort((a, b) => minRatio(b, bgs) - minRatio(a, bgs))[0];
  return { color: fallback, ok: false, changed: true };
}
