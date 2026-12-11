import { COMPONENTS, type ComponentEntry } from "./components";
import { COMPOSITIONS, type CompositionEntry } from "./compositions";
import { STYLE_BY_ID, STYLES, type StyleEntry } from "./styles";
import { SUBJECTS, TWISTS } from "./subjects";

export type PickMode = "fresh" | "remix" | "invent";

export interface Pick {
  mode: PickMode;
  component: ComponentEntry;
  /** Stored in blocks.style: a deck id, "a+b" for remixes, or "invent". */
  styleId: string;
  /** Display name (invent mode: placeholder until the model names it). */
  styleLabel: string;
  /** Deck entries involved (1 for fresh, 2 for remix, 1 seed for invent). */
  styles: StyleEntry[];
  /** One chosen palette hint per entry in `styles`. */
  palettes: string[];
  /** How the specimen is arranged. */
  composition: CompositionEntry;
  /** What it's for: drives every title and line of copy. */
  subject: string;
  /** An optional push in a new direction ("dark-mode take", "oversized type"…). */
  twist: string | null;
}

export interface RecentBlock {
  component: string;
  style: string;
  /** From the stored spec's brief; absent on older blocks. */
  composition?: string | null;
  subject?: string | null;
  /** Who built it (`archive:…` for a replay); lets the loop alternate new builds and replays. */
  model?: string;
}

export type Rng = () => number;

/** Small seeded PRNG for deterministic tests. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const choose = <T>(xs: readonly T[], rng: Rng): T => xs[Math.floor(rng() * xs.length)];

export const PICK_WEIGHTS = { fresh: 0.55, remix: 0.3, invent: 0.15 } as const;
/** How far back an exact (component, style) pair is excluded. */
export const RECENT_PAIR_WINDOW = 30;
/** No component repeats within this many blocks. */
export const RECENT_COMPONENT_WINDOW = 3;
/** No style repeats within this many blocks. */
export const RECENT_STYLE_WINDOW = 8;
/** No style family (look-alike group) repeats within this many blocks. */
export const RECENT_FAMILY_WINDOW = 3;
/** No composition repeats within this many blocks. */
export const RECENT_COMPOSITION_WINDOW = 4;
/** No subject repeats within this many blocks. */
export const RECENT_SUBJECT_WINDOW = 12;
/** Share of blocks that get a twist. */
export const TWIST_RATE = 0.3;

const baseStyles = (styleId: string) => styleId.split("+");
const familiesOf = (styleId: string) => baseStyles(styleId).flatMap((id) => STYLE_BY_ID.get(id)?.family ?? []);
/** Prefer items not in `avoid`; fall back to everything rather than nothing. */
const fresh = <T>(xs: readonly T[], avoid: (x: T) => boolean): readonly T[] => {
  const ok = xs.filter((x) => !avoid(x));
  return ok.length ? ok : xs;
};

/**
 * Choose what to build next. `recent` is newest-first. Never repeats a recent
 * exact pair, avoids the last few components, styles, style families,
 * compositions and subjects, and often remixes two styles or lets the model
 * invent one. Every block also gets a palette variant, a composition, a
 * subject and sometimes a twist, so one style never looks the same twice.
 */
export function pickNext(recent: readonly RecentBlock[], rng: Rng = Math.random): Pick {
  const recentComponents = new Set(recent.slice(0, RECENT_COMPONENT_WINDOW).map((b) => b.component));
  const recentStyles = new Set(recent.slice(0, RECENT_STYLE_WINDOW).flatMap((b) => baseStyles(b.style)));
  const recentFamilies = new Set(recent.slice(0, RECENT_FAMILY_WINDOW).flatMap((b) => familiesOf(b.style)));
  const recentPairs = new Set(recent.slice(0, RECENT_PAIR_WINDOW).map((b) => `${b.component}|${b.style}`));
  const recentCompositions = new Set(recent.slice(0, RECENT_COMPOSITION_WINDOW).map((b) => b.composition));
  const recentSubjects = new Set(recent.slice(0, RECENT_SUBJECT_WINDOW).map((b) => b.subject));

  const component = choose(fresh(COMPONENTS, (c) => recentComponents.has(c.id)), rng);
  const unseen = fresh(STYLES, (s) => recentStyles.has(s.id) || recentPairs.has(`${component.id}|${s.id}`));
  const pool = fresh(unseen, (s) => recentFamilies.has(s.family));
  const composition = choose(fresh(COMPOSITIONS, (c) => recentCompositions.has(c.id)), rng);
  const subject = choose(fresh(SUBJECTS, (x) => recentSubjects.has(x)), rng);
  const twist = rng() < TWIST_RATE ? choose(TWISTS, rng) : null;
  const extras = { composition, subject, twist };
  const palette = (s: StyleEntry) => choose(s.palettes, rng);

  const roll = rng();
  if (roll < PICK_WEIGHTS.invent) {
    const seed = choose(pool, rng);
    return { mode: "invent", component, styleId: "invent", styleLabel: "Invented style", styles: [seed], palettes: [palette(seed)], ...extras };
  }
  if (roll < PICK_WEIGHTS.invent + PICK_WEIGHTS.remix && pool.length >= 2) {
    const a = choose(pool, rng);
    // Remix across families: blending two look-alikes adds nothing.
    const b = choose(fresh(pool.filter((s) => s.id !== a.id), (s) => s.family === a.family), rng);
    return { mode: "remix", component, styleId: `${a.id}+${b.id}`, styleLabel: `${a.name} × ${b.name}`, styles: [a, b], palettes: [palette(a), palette(b)], ...extras };
  }
  const s = choose(pool, rng);
  return { mode: "fresh", component, styleId: s.id, styleLabel: s.name, styles: [s], palettes: [palette(s)], ...extras };
}
