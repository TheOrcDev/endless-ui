import { COMPONENTS, type ComponentEntry } from "./components";
import { STYLES, type StyleEntry } from "./styles";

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
}

export interface RecentBlock {
  component: string;
  style: string;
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

export const PICK_WEIGHTS = { fresh: 0.75, remix: 0.2, invent: 0.05 } as const;
/** How far back an exact (component, style) pair is excluded. */
export const RECENT_PAIR_WINDOW = 30;
/** No component repeats within this many blocks. */
export const RECENT_COMPONENT_WINDOW = 3;
/** No style repeats within this many blocks. */
export const RECENT_STYLE_WINDOW = 8;

const baseStyles = (styleId: string) => styleId.split("+");

/**
 * Choose what to build next. `recent` is newest-first. Never repeats a recent
 * exact pair, avoids the last few components and styles, and occasionally
 * remixes two styles or lets the model invent one.
 */
export function pickNext(recent: readonly RecentBlock[], rng: Rng = Math.random): Pick {
  const recentComponents = new Set(recent.slice(0, RECENT_COMPONENT_WINDOW).map((b) => b.component));
  const recentStyles = new Set(recent.slice(0, RECENT_STYLE_WINDOW).flatMap((b) => baseStyles(b.style)));
  const recentPairs = new Set(recent.slice(0, RECENT_PAIR_WINDOW).map((b) => `${b.component}|${b.style}`));

  const components = COMPONENTS.filter((c) => !recentComponents.has(c.id));
  const component = choose(components.length ? components : COMPONENTS, rng);
  const freshStyles = STYLES.filter((s) => !recentStyles.has(s.id) && !recentPairs.has(`${component.id}|${s.id}`));
  const pool = freshStyles.length ? freshStyles : STYLES;

  const roll = rng();
  if (roll < PICK_WEIGHTS.invent) {
    const seed = choose(pool, rng);
    return { mode: "invent", component, styleId: "invent", styleLabel: "Invented style", styles: [seed] };
  }
  if (roll < PICK_WEIGHTS.invent + PICK_WEIGHTS.remix && pool.length >= 2) {
    const a = choose(pool, rng);
    const rest = pool.filter((s) => s.id !== a.id);
    const b = choose(rest, rng);
    return { mode: "remix", component, styleId: `${a.id}+${b.id}`, styleLabel: `${a.name} × ${b.name}`, styles: [a, b] };
  }
  const s = choose(pool, rng);
  return { mode: "fresh", component, styleId: s.id, styleLabel: s.name, styles: [s] };
}
